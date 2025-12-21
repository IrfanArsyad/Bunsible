import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models.user import User, UserRole
from app.models.schedule import Schedule
from app.models.playbook import Playbook
from app.models.inventory import Inventory
from app.schemas.schedule import ScheduleCreate, ScheduleUpdate, ScheduleResponse
from app.utils.auth import get_current_active_user, require_role
from app.services.scheduler import SchedulerService

router = APIRouter()


def get_scheduler() -> SchedulerService:
    return SchedulerService()


@router.get("", response_model=List[ScheduleResponse])
async def list_schedules(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all schedules"""
    return db.query(Schedule).order_by(Schedule.name).all()


@router.post("", response_model=ScheduleResponse)
async def create_schedule(
    schedule_data: ScheduleCreate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db),
    scheduler: SchedulerService = Depends(get_scheduler)
):
    """Create a new schedule"""
    # Validate playbook exists
    playbook = db.query(Playbook).filter(Playbook.id == schedule_data.playbook_id).first()
    if not playbook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found"
        )

    # Validate inventory exists
    inventory = db.query(Inventory).filter(Inventory.id == schedule_data.inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    # Validate cron expression
    try:
        from apscheduler.triggers.cron import CronTrigger
        CronTrigger.from_crontab(schedule_data.cron_expression)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid cron expression: {str(e)}"
        )

    extra_vars_json = None
    if schedule_data.extra_vars:
        extra_vars_json = json.dumps(schedule_data.extra_vars)

    schedule = Schedule(
        name=schedule_data.name,
        description=schedule_data.description,
        playbook_id=schedule_data.playbook_id,
        inventory_id=schedule_data.inventory_id,
        cron_expression=schedule_data.cron_expression,
        extra_vars=extra_vars_json,
        limit_hosts=schedule_data.limit_hosts,
        tags=schedule_data.tags,
        skip_tags=schedule_data.skip_tags,
        verbosity=schedule_data.verbosity,
        created_by=current_user.id,
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)

    # Add to scheduler
    scheduler.add_schedule(schedule)

    # Refresh to get next_run
    db.refresh(schedule)
    return schedule


@router.get("/{schedule_id}", response_model=ScheduleResponse)
async def get_schedule(
    schedule_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get schedule by ID"""
    schedule = db.query(Schedule).filter(Schedule.id == schedule_id).first()
    if not schedule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Schedule not found"
        )
    return schedule


@router.put("/{schedule_id}", response_model=ScheduleResponse)
async def update_schedule(
    schedule_id: int,
    schedule_data: ScheduleUpdate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db),
    scheduler: SchedulerService = Depends(get_scheduler)
):
    """Update a schedule"""
    schedule = db.query(Schedule).filter(Schedule.id == schedule_id).first()
    if not schedule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Schedule not found"
        )

    if schedule_data.name:
        schedule.name = schedule_data.name
    if schedule_data.description is not None:
        schedule.description = schedule_data.description
    if schedule_data.playbook_id:
        playbook = db.query(Playbook).filter(Playbook.id == schedule_data.playbook_id).first()
        if not playbook:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Playbook not found"
            )
        schedule.playbook_id = schedule_data.playbook_id
    if schedule_data.inventory_id:
        inventory = db.query(Inventory).filter(Inventory.id == schedule_data.inventory_id).first()
        if not inventory:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Inventory not found"
            )
        schedule.inventory_id = schedule_data.inventory_id
    if schedule_data.cron_expression:
        try:
            from apscheduler.triggers.cron import CronTrigger
            CronTrigger.from_crontab(schedule_data.cron_expression)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid cron expression: {str(e)}"
            )
        schedule.cron_expression = schedule_data.cron_expression
    if schedule_data.is_active is not None:
        schedule.is_active = schedule_data.is_active
    if schedule_data.extra_vars is not None:
        schedule.extra_vars = json.dumps(schedule_data.extra_vars)
    if schedule_data.limit_hosts is not None:
        schedule.limit_hosts = schedule_data.limit_hosts
    if schedule_data.tags is not None:
        schedule.tags = schedule_data.tags
    if schedule_data.skip_tags is not None:
        schedule.skip_tags = schedule_data.skip_tags
    if schedule_data.verbosity is not None:
        schedule.verbosity = schedule_data.verbosity

    db.commit()
    db.refresh(schedule)

    # Update scheduler
    scheduler.update_schedule(schedule)

    db.refresh(schedule)
    return schedule


@router.delete("/{schedule_id}")
async def delete_schedule(
    schedule_id: int,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db),
    scheduler: SchedulerService = Depends(get_scheduler)
):
    """Delete a schedule"""
    schedule = db.query(Schedule).filter(Schedule.id == schedule_id).first()
    if not schedule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Schedule not found"
        )

    # Remove from scheduler
    scheduler.remove_schedule(schedule_id)

    db.delete(schedule)
    db.commit()
    return {"message": "Schedule deleted successfully"}


@router.post("/{schedule_id}/toggle")
async def toggle_schedule(
    schedule_id: int,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db),
    scheduler: SchedulerService = Depends(get_scheduler)
):
    """Toggle schedule active status"""
    schedule = db.query(Schedule).filter(Schedule.id == schedule_id).first()
    if not schedule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Schedule not found"
        )

    schedule.is_active = not schedule.is_active
    db.commit()

    # Update scheduler
    scheduler.update_schedule(schedule)

    db.refresh(schedule)
    return {"is_active": schedule.is_active}
