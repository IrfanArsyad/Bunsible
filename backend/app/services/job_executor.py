import asyncio
import json
import logging
from datetime import datetime
from typing import Dict, Any, Optional, Callable
from sqlalchemy.orm import Session
from app.models.job import Job, JobLog, JobStatus
from app.models.playbook import Playbook
from app.models.inventory import Inventory
from app.models.notification import NotificationEvent
from app.models.variable import Variable, VariableScope
from app.services.ansible_service import AnsibleService
from app.utils.file_manager import FileManager
from app.config import settings

logger = logging.getLogger(__name__)


class JobExecutor:
    """Service for executing Ansible jobs in the background"""

    def __init__(self, db: Session):
        self.db = db
        self.ansible = AnsibleService()
        self.running_jobs: Dict[int, Any] = {}

    async def execute_job(
        self,
        job_id: int,
        event_callback: Optional[Callable] = None
    ) -> None:
        """Execute a job asynchronously"""
        job = self.db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return

        playbook = self.db.query(Playbook).filter(Playbook.id == job.playbook_id).first()
        inventory = self.db.query(Inventory).filter(Inventory.id == job.inventory_id).first()

        if not playbook or not inventory:
            job.status = JobStatus.FAILED
            self.db.commit()
            return

        # Prepare paths
        playbook_path = str(settings.PLAYBOOKS_DIR / playbook.file_path)
        inventory_path = str(settings.INVENTORIES_DIR / f"{inventory.name}.yml")

        # Generate inventory file
        await self._generate_inventory_file(inventory)

        # Update job status
        job.status = JobStatus.RUNNING
        job.started_at = datetime.utcnow()
        self.db.commit()

        # Get merged variables from database (with decryption)
        merged_vars = self._get_merged_variables(job.playbook_id, job.inventory_id)

        # Parse user-provided extra vars
        user_extra_vars = {}
        if job.extra_vars:
            try:
                user_extra_vars = json.loads(job.extra_vars) if isinstance(job.extra_vars, str) else job.extra_vars
            except json.JSONDecodeError:
                pass

        # Merge: database vars < user extra vars (user takes precedence)
        extra_vars = {**merged_vars, **user_extra_vars}

        # Event handler for capturing logs
        def event_handler(event: Dict[str, Any]) -> None:
            self._save_event(job.id, event)
            if event_callback:
                event_callback(event)

        try:
            # Run playbook
            runner_ident, runner = self.ansible.run_playbook(
                playbook_path=playbook_path,
                inventory_path=inventory_path,
                extra_vars=extra_vars,
                limit=job.limit_hosts,
                tags=job.tags,
                skip_tags=job.skip_tags,
                verbosity=job.verbosity,
                forks=job.forks,
                check=bool(job.check_mode),
                diff=bool(job.diff_mode),
                event_handler=event_handler,
            )

            job.runner_ident = runner_ident
            job.artifact_dir = str(settings.ANSIBLE_ARTIFACTS_DIR / runner_ident)

            # Determine final status
            if runner.status == "successful":
                job.status = JobStatus.SUCCESSFUL
            elif runner.status == "canceled":
                job.status = JobStatus.CANCELED
            else:
                job.status = JobStatus.FAILED

        except Exception as e:
            job.status = JobStatus.FAILED
            self._save_event(job.id, {
                "event": "error",
                "event_data": {"error": str(e)}
            })

        job.finished_at = datetime.utcnow()
        self.db.commit()

        # Send notification
        await self._send_job_notification(job)

    async def _send_job_notification(self, job: Job) -> None:
        """Send notification based on job status"""
        try:
            from app.services.notification_service import NotificationService

            notification_service = NotificationService(self.db)

            if job.status == JobStatus.SUCCESSFUL:
                event = NotificationEvent.JOB_COMPLETED
            elif job.status == JobStatus.FAILED:
                event = NotificationEvent.JOB_FAILED
            else:
                return  # Don't notify for other statuses

            await notification_service.notify_job_event(job, event)
        except Exception as e:
            logger.error(f"Failed to send notification for job {job.id}: {e}")

    async def execute_job_async(
        self,
        job_id: int,
        event_callback: Optional[Callable] = None
    ) -> None:
        """Execute job in background using asyncio"""
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(
            None,
            lambda: asyncio.run(self.execute_job(job_id, event_callback))
        )

    def _save_event(self, job_id: int, event: Dict[str, Any]) -> None:
        """Save an ansible event to the database"""
        try:
            event_type = event.get("event", "")
            event_data = event.get("event_data", {})

            log = JobLog(
                job_id=job_id,
                event_type=event_type,
                event_data=json.dumps(event_data),
                host=event_data.get("host"),
                task=event_data.get("task"),
                output=self._extract_output(event_data),
            )
            self.db.add(log)
            self.db.commit()
        except Exception:
            self.db.rollback()

    def _extract_output(self, event_data: Dict[str, Any]) -> Optional[str]:
        """Extract human-readable output from event data"""
        res = event_data.get("res", {})
        if isinstance(res, dict):
            if "stdout" in res:
                return res["stdout"]
            if "msg" in res:
                return str(res["msg"])
            if "stderr" in res:
                return res["stderr"]
        return None

    async def _generate_inventory_file(self, inventory: Inventory) -> None:
        """Generate inventory file from database records"""
        hosts = []
        for host in inventory.hosts:
            host_data = {
                "hostname": host.hostname,
                "ip_address": host.ip_address,
                "port": host.port,
                "ansible_user": host.ansible_user,
                "variables": host.variables,
            }
            hosts.append(host_data)

        groups = []
        for group in inventory.groups:
            group_data = {
                "name": group.name,
                "variables": group.variables,
                "hosts": [{"hostname": h.hostname} for h in group.hosts],
            }
            groups.append(group_data)

        content = FileManager.generate_inventory_file(hosts, groups, inventory.name)
        inventory_path = settings.INVENTORIES_DIR / f"{inventory.name}.yml"
        FileManager.write_file_sync(inventory_path, content)

    def cancel_job(self, job_id: int) -> bool:
        """Cancel a running job"""
        job = self.db.query(Job).filter(Job.id == job_id).first()
        if not job or not job.runner_ident:
            return False

        if job.status != JobStatus.RUNNING:
            return False

        success = self.ansible.cancel_job(job.runner_ident)
        if success:
            job.status = JobStatus.CANCELED
            job.finished_at = datetime.utcnow()
            self.db.commit()

        return success

    def get_job_logs(self, job_id: int, limit: int = 100, offset: int = 0) -> list:
        """Get logs for a job"""
        logs = (
            self.db.query(JobLog)
            .filter(JobLog.job_id == job_id)
            .order_by(JobLog.id.asc())
            .offset(offset)
            .limit(limit)
            .all()
        )
        return logs

    def _get_merged_variables(self, playbook_id: int, inventory_id: int) -> dict:
        """Get merged variables from database with decryption.

        Precedence: Global < Inventory < Playbook
        """
        from app.services.encryption_service import encryption_service

        result = {}

        # Global variables
        global_vars = self.db.query(Variable).filter(
            Variable.scope == VariableScope.GLOBAL
        ).all()

        # Inventory-scoped variables
        inventory_vars = self.db.query(Variable).filter(
            Variable.scope == VariableScope.INVENTORY,
            Variable.inventory_id == inventory_id
        ).all()

        # Playbook-scoped variables
        playbook_vars = self.db.query(Variable).filter(
            Variable.scope == VariableScope.PLAYBOOK,
            Variable.playbook_id == playbook_id
        ).all()

        # Merge with precedence: global < inventory < playbook
        for var in global_vars + inventory_vars + playbook_vars:
            value = var.value
            if var.is_encrypted:
                try:
                    value = encryption_service.decrypt(value)
                except Exception as e:
                    logger.error(f"Failed to decrypt variable {var.name}: {e}")
                    continue
            result[var.name] = value

        return result
