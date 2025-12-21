import json
import uuid
import ansible_runner
from pathlib import Path
from typing import Dict, Any, Optional, Callable, Generator
from app.config import settings


class AnsibleService:
    """Service for running Ansible playbooks using ansible-runner"""

    def __init__(self):
        self.artifacts_dir = settings.ANSIBLE_ARTIFACTS_DIR
        self.playbooks_dir = settings.PLAYBOOKS_DIR
        self.inventories_dir = settings.INVENTORIES_DIR

    def run_playbook(
        self,
        playbook_path: str,
        inventory_path: str,
        extra_vars: Optional[Dict[str, Any]] = None,
        limit: Optional[str] = None,
        tags: Optional[str] = None,
        skip_tags: Optional[str] = None,
        verbosity: int = 0,
        forks: int = 5,
        check: bool = False,
        diff: bool = False,
        event_handler: Optional[Callable] = None,
    ) -> tuple[str, ansible_runner.Runner]:
        """
        Run an Ansible playbook and return the runner object

        Args:
            playbook_path: Path to playbook file
            inventory_path: Path to inventory file
            extra_vars: Extra variables to pass to playbook
            limit: Limit hosts pattern
            tags: Tags to run
            skip_tags: Tags to skip
            verbosity: Verbosity level (0-4)
            forks: Number of parallel processes
            check: Check mode (dry run)
            diff: Show diff
            event_handler: Callback for events

        Returns:
            Tuple of (runner_ident, runner object)
        """
        runner_ident = str(uuid.uuid4())[:8]

        cmdline_args = []
        if limit:
            cmdline_args.extend(['--limit', limit])
        if tags:
            cmdline_args.extend(['--tags', tags])
        if skip_tags:
            cmdline_args.extend(['--skip-tags', skip_tags])
        if check:
            cmdline_args.append('--check')
        if diff:
            cmdline_args.append('--diff')
        if verbosity > 0:
            cmdline_args.append('-' + 'v' * min(verbosity, 4))

        runner = ansible_runner.run(
            private_data_dir=str(self.artifacts_dir),
            playbook=playbook_path,
            inventory=inventory_path,
            extravars=extra_vars or {},
            forks=forks,
            ident=runner_ident,
            event_handler=event_handler,
            quiet=True,
        )

        return runner_ident, runner

    def run_playbook_async(
        self,
        playbook_path: str,
        inventory_path: str,
        extra_vars: Optional[Dict[str, Any]] = None,
        limit: Optional[str] = None,
        tags: Optional[str] = None,
        skip_tags: Optional[str] = None,
        verbosity: int = 0,
        forks: int = 5,
        check: bool = False,
        diff: bool = False,
    ) -> tuple[str, ansible_runner.Runner]:
        """
        Run an Ansible playbook asynchronously

        Returns:
            Tuple of (runner_ident, runner thread)
        """
        runner_ident = str(uuid.uuid4())[:8]

        cmdline = []
        if limit:
            cmdline.extend(['--limit', limit])
        if tags:
            cmdline.extend(['--tags', tags])
        if skip_tags:
            cmdline.extend(['--skip-tags', skip_tags])
        if check:
            cmdline.append('--check')
        if diff:
            cmdline.append('--diff')
        if verbosity > 0:
            cmdline.append('-' + 'v' * min(verbosity, 4))

        thread, runner = ansible_runner.run_async(
            private_data_dir=str(self.artifacts_dir),
            playbook=playbook_path,
            inventory=inventory_path,
            extravars=extra_vars or {},
            forks=forks,
            ident=runner_ident,
            quiet=True,
        )

        return runner_ident, thread, runner

    def get_runner_status(self, runner_ident: str) -> Dict[str, Any]:
        """Get status of a running or completed job"""
        artifact_dir = self.artifacts_dir / runner_ident

        status_file = artifact_dir / "artifacts" / runner_ident / "status"
        rc_file = artifact_dir / "artifacts" / runner_ident / "rc"

        status = "unknown"
        rc = None

        if status_file.exists():
            status = status_file.read_text().strip()
        if rc_file.exists():
            rc = int(rc_file.read_text().strip())

        return {
            "ident": runner_ident,
            "status": status,
            "rc": rc,
        }

    def get_runner_events(self, runner_ident: str) -> Generator[Dict[str, Any], None, None]:
        """Get events from a job run"""
        artifact_dir = self.artifacts_dir / runner_ident / "artifacts" / runner_ident / "job_events"

        if not artifact_dir.exists():
            return

        for event_file in sorted(artifact_dir.glob("*.json")):
            try:
                with open(event_file) as f:
                    yield json.load(f)
            except (json.JSONDecodeError, IOError):
                continue

    def cancel_job(self, runner_ident: str) -> bool:
        """Cancel a running job"""
        try:
            ansible_runner.Runner.cancel(runner_ident)
            return True
        except Exception:
            return False

    def validate_playbook(self, playbook_path: str) -> tuple[bool, Optional[str]]:
        """Validate playbook syntax using ansible-playbook --syntax-check"""
        try:
            import subprocess
            result = subprocess.run(
                ['ansible-playbook', '--syntax-check', playbook_path],
                capture_output=True,
                text=True,
                timeout=30
            )
            if result.returncode == 0:
                return True, None
            return False, result.stderr
        except subprocess.TimeoutExpired:
            return False, "Syntax check timed out"
        except FileNotFoundError:
            return False, "ansible-playbook not found"
        except Exception as e:
            return False, str(e)

    def list_galaxy_roles(self) -> list:
        """List installed Ansible Galaxy roles"""
        roles = []
        roles_dir = settings.ROLES_DIR
        if roles_dir.exists():
            for role_dir in roles_dir.iterdir():
                if role_dir.is_dir():
                    meta_file = role_dir / "meta" / "main.yml"
                    role_info = {"name": role_dir.name, "path": str(role_dir)}
                    if meta_file.exists():
                        import yaml
                        with open(meta_file) as f:
                            meta = yaml.safe_load(f)
                            if meta and "galaxy_info" in meta:
                                role_info.update(meta["galaxy_info"])
                    roles.append(role_info)
        return roles

    def install_galaxy_role(self, role_name: str) -> tuple[bool, str]:
        """Install a role from Ansible Galaxy"""
        try:
            import subprocess
            result = subprocess.run(
                ['ansible-galaxy', 'install', role_name, '-p', str(settings.ROLES_DIR)],
                capture_output=True,
                text=True,
                timeout=120
            )
            if result.returncode == 0:
                return True, result.stdout
            return False, result.stderr
        except subprocess.TimeoutExpired:
            return False, "Installation timed out"
        except FileNotFoundError:
            return False, "ansible-galaxy not found"
        except Exception as e:
            return False, str(e)
