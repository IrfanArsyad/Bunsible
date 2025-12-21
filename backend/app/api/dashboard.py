from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.models.user import User
from app.models.inventory import Inventory, Host
from app.models.playbook import Playbook
from app.models.job import Job, JobStatus
from app.models.schedule import Schedule
from app.utils.auth import get_current_active_user

router = APIRouter()


@router.get("/stats")
async def get_dashboard_stats(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get dashboard statistics"""
    # Job statistics
    job_stats = {
        "total": db.query(Job).count(),
        "pending": db.query(Job).filter(Job.status == JobStatus.PENDING).count(),
        "running": db.query(Job).filter(Job.status == JobStatus.RUNNING).count(),
        "successful": db.query(Job).filter(Job.status == JobStatus.SUCCESSFUL).count(),
        "failed": db.query(Job).filter(Job.status == JobStatus.FAILED).count(),
        "canceled": db.query(Job).filter(Job.status == JobStatus.CANCELED).count(),
    }

    # Count entities
    inventory_count = db.query(Inventory).count()
    host_count = db.query(Host).count()
    playbook_count = db.query(Playbook).count()
    schedule_count = db.query(Schedule).filter(Schedule.is_active == True).count()

    # Recent jobs
    recent_jobs = (
        db.query(Job)
        .order_by(Job.created_at.desc())
        .limit(10)
        .all()
    )

    return {
        "jobs": job_stats,
        "inventories": inventory_count,
        "hosts": host_count,
        "playbooks": playbook_count,
        "active_schedules": schedule_count,
        "recent_jobs": [
            {
                "id": job.id,
                "name": job.name,
                "status": job.status.value,
                "created_at": job.created_at.isoformat() if job.created_at else None,
                "finished_at": job.finished_at.isoformat() if job.finished_at else None,
            }
            for job in recent_jobs
        ],
    }


@router.get("/job-history")
async def get_job_history(
    days: int = 7,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get job history for charting"""
    from datetime import datetime, timedelta

    start_date = datetime.utcnow() - timedelta(days=days)

    # Get jobs grouped by date and status
    jobs = (
        db.query(
            func.date(Job.created_at).label("date"),
            Job.status,
            func.count(Job.id).label("count")
        )
        .filter(Job.created_at >= start_date)
        .group_by(func.date(Job.created_at), Job.status)
        .all()
    )

    # Format data for charts
    history = {}
    for job in jobs:
        date_str = str(job.date)
        if date_str not in history:
            history[date_str] = {
                "date": date_str,
                "successful": 0,
                "failed": 0,
                "canceled": 0,
                "total": 0,
            }
        history[date_str][job.status.value] = job.count
        history[date_str]["total"] += job.count

    # Sort by date
    sorted_history = sorted(history.values(), key=lambda x: x["date"])

    return sorted_history
