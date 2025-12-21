import json
import logging
import ansible_runner
from datetime import datetime
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.inventory import Host, HostFacts, Inventory
from app.config import settings
from app.utils.file_manager import FileManager

logger = logging.getLogger(__name__)


class FactsService:
    """Service for gathering and managing Ansible facts"""

    def __init__(self, db: Session):
        self.db = db

    def gather_facts(self, host_id: int) -> Dict[str, Any]:
        """Gather facts from a single host using ansible setup module"""
        host = self.db.query(Host).filter(Host.id == host_id).first()
        if not host:
            raise ValueError("Host not found")

        # Update or create facts record
        facts_record = self.db.query(HostFacts).filter(
            HostFacts.host_id == host_id
        ).first()

        if not facts_record:
            facts_record = HostFacts(host_id=host_id)
            self.db.add(facts_record)

        facts_record.gather_status = "gathering"
        self.db.commit()

        try:
            # Generate temporary inventory for single host
            inventory_content = self._generate_single_host_inventory(host)
            inventory_path = settings.INVENTORIES_DIR / f"_temp_facts_{host.id}.yml"
            FileManager.write_file_sync(inventory_path, inventory_content)

            # Run ansible setup module
            runner = ansible_runner.run(
                private_data_dir=str(settings.ANSIBLE_ARTIFACTS_DIR),
                module='setup',
                host_pattern=host.hostname,
                inventory=str(inventory_path),
                quiet=True,
            )

            # Parse results
            facts = {}
            for event in runner.events:
                if event.get('event') == 'runner_on_ok':
                    event_data = event.get('event_data', {})
                    res = event_data.get('res', {})
                    facts = res.get('ansible_facts', {})
                    break

            # Clean up temp inventory
            try:
                inventory_path.unlink(missing_ok=True)
            except Exception:
                pass

            if runner.status == 'successful' and facts:
                facts_record.facts_data = json.dumps(facts)
                facts_record.gather_status = "success"
                facts_record.gathered_at = datetime.utcnow()
                facts_record.error_message = None
            else:
                facts_record.gather_status = "failed"
                facts_record.error_message = f"Runner status: {runner.status}"
                if not facts:
                    facts_record.error_message = "No facts returned"

            self.db.commit()
            return facts

        except Exception as e:
            logger.error(f"Failed to gather facts for host {host_id}: {e}")
            facts_record.gather_status = "failed"
            facts_record.error_message = str(e)
            self.db.commit()
            raise

    def gather_inventory_facts(self, inventory_id: int) -> Dict[int, str]:
        """Gather facts from all hosts in an inventory"""
        inventory = self.db.query(Inventory).filter(
            Inventory.id == inventory_id
        ).first()
        if not inventory:
            raise ValueError("Inventory not found")

        results = {}
        for host in inventory.hosts:
            try:
                self.gather_facts(host.id)
                results[host.id] = "success"
            except Exception as e:
                results[host.id] = f"failed: {str(e)}"

        return results

    def get_cached_facts(self, host_id: int) -> Optional[Dict[str, Any]]:
        """Get cached facts for a host"""
        facts_record = self.db.query(HostFacts).filter(
            HostFacts.host_id == host_id
        ).first()

        if not facts_record or not facts_record.facts_data:
            return None

        try:
            return json.loads(facts_record.facts_data)
        except json.JSONDecodeError:
            return None

    def get_facts_status(self, host_id: int) -> Dict[str, Any]:
        """Get facts status for a host"""
        facts_record = self.db.query(HostFacts).filter(
            HostFacts.host_id == host_id
        ).first()

        if not facts_record:
            return {
                "host_id": host_id,
                "status": "never_gathered",
                "gathered_at": None,
                "error_message": None
            }

        return {
            "host_id": host_id,
            "status": facts_record.gather_status,
            "gathered_at": facts_record.gathered_at,
            "error_message": facts_record.error_message
        }

    def _generate_single_host_inventory(self, host: Host) -> str:
        """Generate inventory content for a single host"""
        lines = ["all:", "  hosts:"]
        lines.append(f"    {host.hostname}:")

        if host.ip_address:
            lines.append(f"      ansible_host: {host.ip_address}")
        if host.port and host.port != 22:
            lines.append(f"      ansible_port: {host.port}")
        if host.ansible_user:
            lines.append(f"      ansible_user: {host.ansible_user}")

        # Parse host variables
        if host.variables:
            try:
                variables = json.loads(host.variables)
                for key, value in variables.items():
                    lines.append(f"      {key}: {value}")
            except json.JSONDecodeError:
                pass

        return "\n".join(lines) + "\n"
