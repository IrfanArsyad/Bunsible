import os
import yaml
import json
import aiofiles
from pathlib import Path
from typing import Dict, Any, Optional, List
from app.config import settings


class FileManager:
    """Utility class for managing Ansible files"""

    @staticmethod
    async def read_file(file_path: Path) -> str:
        """Read file content asynchronously"""
        async with aiofiles.open(file_path, mode='r') as f:
            return await f.read()

    @staticmethod
    async def write_file(file_path: Path, content: str) -> None:
        """Write content to file asynchronously"""
        file_path.parent.mkdir(parents=True, exist_ok=True)
        async with aiofiles.open(file_path, mode='w') as f:
            await f.write(content)

    @staticmethod
    def read_file_sync(file_path: Path) -> str:
        """Read file content synchronously"""
        with open(file_path, 'r') as f:
            return f.read()

    @staticmethod
    def write_file_sync(file_path: Path, content: str) -> None:
        """Write content to file synchronously"""
        file_path.parent.mkdir(parents=True, exist_ok=True)
        with open(file_path, 'w') as f:
            f.write(content)

    @staticmethod
    def delete_file(file_path: Path) -> bool:
        """Delete a file"""
        if file_path.exists():
            file_path.unlink()
            return True
        return False

    @staticmethod
    def list_files(directory: Path, pattern: str = "*") -> List[Path]:
        """List files in directory matching pattern"""
        if not directory.exists():
            return []
        return list(directory.glob(pattern))

    @staticmethod
    def validate_yaml(content: str) -> tuple[bool, Optional[str]]:
        """Validate YAML content"""
        try:
            yaml.safe_load(content)
            return True, None
        except yaml.YAMLError as e:
            return False, str(e)

    @staticmethod
    def parse_yaml(content: str) -> Dict[str, Any]:
        """Parse YAML content"""
        return yaml.safe_load(content) or {}

    @staticmethod
    def to_yaml(data: Dict[str, Any]) -> str:
        """Convert dict to YAML string"""
        return yaml.dump(data, default_flow_style=False, allow_unicode=True)

    @staticmethod
    def generate_inventory_file(
        hosts: List[Dict[str, Any]],
        groups: List[Dict[str, Any]],
        inventory_name: str
    ) -> str:
        """Generate Ansible inventory file content in YAML format"""
        inventory = {"all": {"hosts": {}, "children": {}}}

        # Add hosts
        for host in hosts:
            host_vars = {}
            if host.get("ip_address"):
                host_vars["ansible_host"] = host["ip_address"]
            if host.get("port") and host["port"] != 22:
                host_vars["ansible_port"] = host["port"]
            if host.get("ansible_user"):
                host_vars["ansible_user"] = host["ansible_user"]
            if host.get("variables"):
                vars_data = host["variables"]
                if isinstance(vars_data, str):
                    vars_data = json.loads(vars_data)
                host_vars.update(vars_data)

            if host_vars:
                inventory["all"]["hosts"][host["hostname"]] = host_vars
            else:
                inventory["all"]["hosts"][host["hostname"]] = None

        # Add groups
        for group in groups:
            group_hosts = {}
            for host in group.get("hosts", []):
                group_hosts[host["hostname"]] = None

            group_vars = {}
            if group.get("variables"):
                vars_data = group["variables"]
                if isinstance(vars_data, str):
                    vars_data = json.loads(vars_data)
                group_vars = vars_data

            inventory["all"]["children"][group["name"]] = {
                "hosts": group_hosts,
            }
            if group_vars:
                inventory["all"]["children"][group["name"]]["vars"] = group_vars

        return yaml.dump(inventory, default_flow_style=False, allow_unicode=True)

    @staticmethod
    def get_playbook_path(filename: str) -> Path:
        """Get full path for a playbook file"""
        if not filename.endswith(('.yml', '.yaml')):
            filename += '.yml'
        return settings.PLAYBOOKS_DIR / filename

    @staticmethod
    def get_inventory_path(filename: str) -> Path:
        """Get full path for an inventory file"""
        if not filename.endswith(('.yml', '.yaml', '.ini')):
            filename += '.yml'
        return settings.INVENTORIES_DIR / filename

    @staticmethod
    def sanitize_filename(name: str) -> str:
        """Sanitize filename to be safe for filesystem"""
        # Remove or replace unsafe characters
        unsafe_chars = ['/', '\\', ':', '*', '?', '"', '<', '>', '|', ' ']
        result = name
        for char in unsafe_chars:
            result = result.replace(char, '_')
        return result.lower()
