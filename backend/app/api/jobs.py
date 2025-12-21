import json
import asyncio
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models.user import User, UserRole
from app.models.job import Job, JobLog, JobStatus
from app.models.playbook import Playbook
from app.models.inventory import Inventory
from app.schemas.job import JobCreate, JobResponse, JobLogResponse, JobListResponse, JobStatsResponse
from app.utils.auth import get_current_active_user, require_role
from app.services.job_executor import JobExecutor
from app.services.audit_service import AuditService

router = APIRouter()


@router.get("", response_model=List[JobListResponse])
async def list_jobs(
    status_filter: Optional[JobStatus] = None,
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all jobs"""
    query = db.query(Job)
    if status_filter:
        query = query.filter(Job.status == status_filter)
    jobs = query.order_by(Job.created_at.desc()).offset(offset).limit(limit).all()
    return jobs


@router.get("/stats", response_model=JobStatsResponse)
async def get_job_stats(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get job statistics"""
    total = db.query(Job).count()
    pending = db.query(Job).filter(Job.status == JobStatus.PENDING).count()
    running = db.query(Job).filter(Job.status == JobStatus.RUNNING).count()
    successful = db.query(Job).filter(Job.status == JobStatus.SUCCESSFUL).count()
    failed = db.query(Job).filter(Job.status == JobStatus.FAILED).count()
    canceled = db.query(Job).filter(Job.status == JobStatus.CANCELED).count()

    return JobStatsResponse(
        total=total,
        pending=pending,
        running=running,
        successful=successful,
        failed=failed,
        canceled=canceled,
    )


@router.post("", response_model=JobResponse)
async def create_job(
    job_data: JobCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Create and run a new job"""
    # Validate playbook exists
    playbook = db.query(Playbook).filter(Playbook.id == job_data.playbook_id).first()
    if not playbook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found"
        )

    # Validate inventory exists
    inventory = db.query(Inventory).filter(Inventory.id == job_data.inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    # Create job name if not provided
    name = job_data.name or f"{playbook.name} on {inventory.name}"

    # Convert extra_vars to JSON string
    extra_vars_json = None
    if job_data.extra_vars:
        extra_vars_json = json.dumps(job_data.extra_vars)

    job = Job(
        name=name,
        playbook_id=job_data.playbook_id,
        inventory_id=job_data.inventory_id,
        status=JobStatus.PENDING,
        extra_vars=extra_vars_json,
        limit_hosts=job_data.limit_hosts,
        tags=job_data.tags,
        skip_tags=job_data.skip_tags,
        verbosity=job_data.verbosity,
        forks=job_data.forks,
        check_mode=1 if job_data.check_mode else 0,
        diff_mode=1 if job_data.diff_mode else 0,
        created_by=current_user.id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # Log job creation
    AuditService.log_run(
        db=db,
        resource_type="job",
        resource_id=job.id,
        resource_name=job.name,
        user_id=current_user.id,
        details={
            "playbook": playbook.name,
            "inventory": inventory.name,
            "check_mode": job_data.check_mode,
        },
        request=request,
    )

    # Execute job in background
    async def run_job():
        executor = JobExecutor(db)
        await executor.execute_job(job.id)

    background_tasks.add_task(run_job)

    return job


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(
    job_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get job by ID"""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found"
        )
    return job


@router.get("/{job_id}/logs", response_model=List[JobLogResponse])
async def get_job_logs(
    job_id: int,
    limit: int = 100,
    offset: int = 0,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get job logs"""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found"
        )

    logs = (
        db.query(JobLog)
        .filter(JobLog.job_id == job_id)
        .order_by(JobLog.id.asc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    # Parse event_data JSON
    result = []
    for log in logs:
        log_dict = {
            "id": log.id,
            "job_id": log.job_id,
            "event_type": log.event_type,
            "event_data": json.loads(log.event_data) if log.event_data else None,
            "host": log.host,
            "task": log.task,
            "output": log.output,
            "timestamp": log.timestamp,
        }
        result.append(JobLogResponse(**log_dict))

    return result


@router.post("/{job_id}/cancel")
async def cancel_job(
    job_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Cancel a running job"""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found"
        )

    if job.status != JobStatus.RUNNING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Job is not running"
        )

    executor = JobExecutor(db)
    success = executor.cancel_job(job_id)

    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to cancel job"
        )

    # Log job cancellation
    AuditService.log_cancel(
        db=db,
        resource_type="job",
        resource_id=job.id,
        resource_name=job.name,
        user_id=current_user.id,
        request=request,
    )

    return {"message": "Job canceled successfully"}


@router.post("/{job_id}/rerun", response_model=JobResponse)
async def rerun_job(
    job_id: int,
    request: Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Rerun a job with the same parameters"""
    original_job = db.query(Job).filter(Job.id == job_id).first()
    if not original_job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found"
        )

    # Create new job with same parameters
    new_job = Job(
        name=f"Rerun: {original_job.name}",
        playbook_id=original_job.playbook_id,
        inventory_id=original_job.inventory_id,
        status=JobStatus.PENDING,
        extra_vars=original_job.extra_vars,
        limit_hosts=original_job.limit_hosts,
        tags=original_job.tags,
        skip_tags=original_job.skip_tags,
        verbosity=original_job.verbosity,
        forks=original_job.forks,
        check_mode=original_job.check_mode,
        diff_mode=original_job.diff_mode,
        created_by=current_user.id,
    )
    db.add(new_job)
    db.commit()
    db.refresh(new_job)

    # Log job rerun
    AuditService.log_run(
        db=db,
        resource_type="job",
        resource_id=new_job.id,
        resource_name=new_job.name,
        user_id=current_user.id,
        details={"original_job_id": original_job.id},
        request=request,
    )

    # Execute job in background
    async def run_job():
        executor = JobExecutor(db)
        await executor.execute_job(new_job.id)

    background_tasks.add_task(run_job)

    return new_job


@router.delete("/{job_id}")
async def delete_job(
    job_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Delete a job and its logs"""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found"
        )

    if job.status == JobStatus.RUNNING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a running job"
        )

    job_name = job.name
    db.delete(job)
    db.commit()

    # Log job deletion
    AuditService.log_delete(
        db=db,
        resource_type="job",
        resource_id=job_id,
        resource_name=job_name,
        user_id=current_user.id,
        request=request,
    )

    return {"message": "Job deleted successfully"}
