import json
from datetime import datetime
from typing import Optional
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models.schedule import Schedule
from app.models.job import Job, JobStatus
from app.services.job_executor import JobExecutor


class SchedulerService:
    """Service for managing scheduled Ansible jobs"""

    _instance: Optional['SchedulerService'] = None
    _scheduler: Optional[AsyncIOScheduler] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._scheduler = AsyncIOScheduler()
        return cls._instance

    @property
    def scheduler(self) -> AsyncIOScheduler:
        return self._scheduler

    def start(self) -> None:
        """Start the scheduler"""
        if not self._scheduler.running:
            self._scheduler.start()
            self._load_schedules()

    def stop(self) -> None:
        """Stop the scheduler"""
        if self._scheduler.running:
            self._scheduler.shutdown()

    def _load_schedules(self) -> None:
        """Load all active schedules from database"""
        db = SessionLocal()
        try:
            schedules = db.query(Schedule).filter(Schedule.is_active == True).all()
            for schedule in schedules:
                self.add_schedule(schedule)
        finally:
            db.close()

    def add_schedule(self, schedule: Schedule) -> bool:
        """Add a schedule to the scheduler"""
        try:
            trigger = CronTrigger.from_crontab(schedule.cron_expression)
            self._scheduler.add_job(
                self._run_scheduled_job,
                trigger=trigger,
                id=f"schedule_{schedule.id}",
                args=[schedule.id],
                replace_existing=True,
            )

            # Update next run time
            db = SessionLocal()
            try:
                db_schedule = db.query(Schedule).filter(Schedule.id == schedule.id).first()
                if db_schedule:
                    job = self._scheduler.get_job(f"schedule_{schedule.id}")
                    if job:
                        db_schedule.next_run = job.next_run_time
                        db.commit()
            finally:
                db.close()

            return True
        except Exception:
            return False

    def remove_schedule(self, schedule_id: int) -> bool:
        """Remove a schedule from the scheduler"""
        try:
            self._scheduler.remove_job(f"schedule_{schedule_id}")
            return True
        except Exception:
            return False

    def update_schedule(self, schedule: Schedule) -> bool:
        """Update an existing schedule"""
        self.remove_schedule(schedule.id)
        if schedule.is_active:
            return self.add_schedule(schedule)
        return True

    async def _run_scheduled_job(self, schedule_id: int) -> None:
        """Run a scheduled job"""
        db = SessionLocal()
        try:
            schedule = db.query(Schedule).filter(Schedule.id == schedule_id).first()
            if not schedule or not schedule.is_active:
                return

            # Create a new job
            extra_vars = None
            if schedule.extra_vars:
                try:
                    extra_vars = json.dumps(
                        json.loads(schedule.extra_vars) if isinstance(schedule.extra_vars, str)
                        else schedule.extra_vars
                    )
                except json.JSONDecodeError:
                    extra_vars = schedule.extra_vars

            job = Job(
                name=f"Scheduled: {schedule.name}",
                playbook_id=schedule.playbook_id,
                inventory_id=schedule.inventory_id,
                status=JobStatus.PENDING,
                extra_vars=extra_vars,
                limit_hosts=schedule.limit_hosts,
                tags=schedule.tags,
                skip_tags=schedule.skip_tags,
                verbosity=schedule.verbosity,
                schedule_id=schedule.id,
                created_by=schedule.created_by,
            )
            db.add(job)
            db.commit()
            db.refresh(job)

            # Update schedule stats
            schedule.last_run = datetime.utcnow()
            schedule.run_count += 1

            # Update next run time
            scheduler_job = self._scheduler.get_job(f"schedule_{schedule.id}")
            if scheduler_job:
                schedule.next_run = scheduler_job.next_run_time

            db.commit()

            # Execute the job
            executor = JobExecutor(db)
            await executor.execute_job(job.id)

        finally:
            db.close()

    def get_next_run(self, schedule_id: int) -> Optional[datetime]:
        """Get the next run time for a schedule"""
        job = self._scheduler.get_job(f"schedule_{schedule_id}")
        if job:
            return job.next_run_time
        return None

    def pause_schedule(self, schedule_id: int) -> bool:
        """Pause a schedule"""
        try:
            self._scheduler.pause_job(f"schedule_{schedule_id}")
            return True
        except Exception:
            return False

    def resume_schedule(self, schedule_id: int) -> bool:
        """Resume a paused schedule"""
        try:
            self._scheduler.resume_job(f"schedule_{schedule_id}")
            return True
        except Exception:
            return False
