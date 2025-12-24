import subprocess
import json
import yaml
import httpx
import re
from pathlib import Path
from typing import Optional, Dict, Any, List, Tuple


class CloudflareService:
    """Service for managing Cloudflare Tunnels via CLI and API"""

    CLOUDFLARED_DIR = Path.home() / ".cloudflared"

    def __init__(self):
        self.cloudflared_dir = self.CLOUDFLARED_DIR
        self.cloudflared_dir.mkdir(parents=True, exist_ok=True)

    # ==================== CLI Operations ====================

    def check_cloudflared_installed(self) -> Tuple[bool, str]:
        """Check if cloudflared is installed and return version"""
        try:
            result = subprocess.run(
                ['cloudflared', '--version'],
                capture_output=True,
                text=True,
                timeout=10
            )
            if result.returncode == 0:
                return True, result.stdout.strip()
            return False, "cloudflared not found"
        except FileNotFoundError:
            return False, "cloudflared not installed"
        except subprocess.TimeoutExpired:
            return False, "cloudflared command timed out"
        except Exception as e:
            return False, str(e)

    def create_tunnel(self, name: str) -> Tuple[bool, Dict[str, Any]]:
        """Create a new tunnel via cloudflared CLI"""
        try:
            result = subprocess.run(
                ['cloudflared', 'tunnel', 'create', name],
                capture_output=True,
                text=True,
                timeout=60
            )
            if result.returncode == 0:
                output = result.stdout + result.stderr
                tunnel_id = self._parse_tunnel_id_from_output(output)
                if tunnel_id:
                    credentials_file = self.cloudflared_dir / f"{tunnel_id}.json"
                    return True, {
                        "tunnel_id": tunnel_id,
                        "name": name,
                        "credentials_file": str(credentials_file),
                        "message": output.strip()
                    }
                return False, {"error": "Could not parse tunnel ID from output"}
            return False, {"error": result.stderr.strip() or result.stdout.strip()}
        except subprocess.TimeoutExpired:
            return False, {"error": "Tunnel creation timed out"}
        except Exception as e:
            return False, {"error": str(e)}

    def delete_tunnel(self, tunnel_id: str, force: bool = False) -> Tuple[bool, str]:
        """Delete a tunnel via cloudflared CLI"""
        try:
            cmd = ['cloudflared', 'tunnel', 'delete']
            if force:
                cmd.append('--force')
            cmd.append(tunnel_id)

            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=60
            )
            if result.returncode == 0:
                return True, result.stdout.strip() or "Tunnel deleted successfully"
            return False, result.stderr.strip() or result.stdout.strip()
        except subprocess.TimeoutExpired:
            return False, "Tunnel deletion timed out"
        except Exception as e:
            return False, str(e)

    def list_tunnels_cli(self) -> Tuple[bool, List[Dict[str, Any]]]:
        """List all tunnels via cloudflared CLI"""
        try:
            result = subprocess.run(
                ['cloudflared', 'tunnel', 'list', '--output', 'json'],
                capture_output=True,
                text=True,
                timeout=30
            )
            if result.returncode == 0 and result.stdout.strip():
                tunnels = json.loads(result.stdout)
                return True, tunnels if tunnels else []
            return True, []
        except json.JSONDecodeError:
            return True, []
        except Exception as e:
            return False, []

    def get_tunnel_info(self, tunnel_id: str) -> Tuple[bool, Dict[str, Any]]:
        """Get tunnel info via cloudflared CLI"""
        try:
            result = subprocess.run(
                ['cloudflared', 'tunnel', 'info', tunnel_id],
                capture_output=True,
                text=True,
                timeout=30
            )
            if result.returncode == 0:
                return True, {"output": result.stdout.strip()}
            return False, {"error": result.stderr.strip()}
        except Exception as e:
            return False, {"error": str(e)}

    # ==================== Service Control ====================

    def get_service_status(self, tunnel_name: str) -> str:
        """Check if cloudflared tunnel is running"""
        try:
            # Check using systemctl first
            service_name = f"cloudflared-{tunnel_name}"
            result = subprocess.run(
                ['systemctl', 'is-active', service_name],
                capture_output=True,
                text=True,
                timeout=10
            )
            if result.stdout.strip() == 'active':
                return 'running'

            # Try alternative service name
            result = subprocess.run(
                ['systemctl', 'is-active', 'cloudflared'],
                capture_output=True,
                text=True,
                timeout=10
            )
            if result.stdout.strip() == 'active':
                return 'running'
        except Exception:
            pass

        # Fall back to checking process
        try:
            result = subprocess.run(
                ['pgrep', '-f', f'cloudflared.*tunnel.*run.*{tunnel_name}'],
                capture_output=True,
                text=True,
                timeout=10
            )
            if result.returncode == 0 and result.stdout.strip():
                return 'running'
        except Exception:
            pass

        return 'stopped'

    def start_tunnel(self, tunnel_name: str, config_file: str) -> Tuple[bool, str]:
        """Start cloudflared tunnel as background process"""
        try:
            # Start tunnel in background
            subprocess.Popen(
                ['cloudflared', 'tunnel', '--config', config_file, 'run', tunnel_name],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True
            )
            return True, f"Tunnel {tunnel_name} started"
        except Exception as e:
            return False, str(e)

    def stop_tunnel(self, tunnel_name: str) -> Tuple[bool, str]:
        """Stop cloudflared tunnel"""
        try:
            result = subprocess.run(
                ['pkill', '-f', f'cloudflared.*tunnel.*run.*{tunnel_name}'],
                capture_output=True,
                text=True,
                timeout=10
            )
            return True, f"Tunnel {tunnel_name} stopped"
        except Exception as e:
            return False, str(e)

    def restart_tunnel(self, tunnel_name: str, config_file: str) -> Tuple[bool, str]:
        """Restart cloudflared tunnel"""
        self.stop_tunnel(tunnel_name)
        import time
        time.sleep(1)
        return self.start_tunnel(tunnel_name, config_file)

    # ==================== Config File Management ====================

    def read_config(self, config_file: str) -> Tuple[bool, Dict[str, Any]]:
        """Read and parse cloudflared config.yml"""
        try:
            with open(config_file, 'r') as f:
                config = yaml.safe_load(f)
            return True, config or {}
        except FileNotFoundError:
            return False, {"error": "Config file not found"}
        except yaml.YAMLError as e:
            return False, {"error": f"YAML parse error: {e}"}
        except Exception as e:
            return False, {"error": str(e)}

    def write_config(self, config_file: str, config: Dict[str, Any]) -> Tuple[bool, str]:
        """Write cloudflared config.yml"""
        try:
            Path(config_file).parent.mkdir(parents=True, exist_ok=True)
            with open(config_file, 'w') as f:
                yaml.dump(config, f, default_flow_style=False, sort_keys=False)
            return True, "Config saved successfully"
        except Exception as e:
            return False, str(e)

    def validate_config(self, config_file: str) -> Tuple[bool, str]:
        """Validate cloudflared config using CLI"""
        try:
            result = subprocess.run(
                ['cloudflared', 'tunnel', '--config', config_file, 'ingress', 'validate'],
                capture_output=True,
                text=True,
                timeout=30
            )
            if result.returncode == 0:
                return True, "Configuration is valid"
            return False, result.stderr.strip() or result.stdout.strip()
        except FileNotFoundError:
            return False, "Config file not found"
        except Exception as e:
            return False, str(e)

    def generate_config(
        self,
        tunnel_id: str,
        credentials_file: str,
        ingress_rules: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """Generate cloudflared config dictionary"""
        config = {
            "tunnel": tunnel_id,
            "credentials-file": credentials_file,
            "ingress": []
        }

        # Add ingress rules
        for rule in ingress_rules:
            ingress_entry = {}
            if rule.get('hostname'):
                ingress_entry['hostname'] = rule['hostname']
            if rule.get('path'):
                ingress_entry['path'] = rule['path']
            ingress_entry['service'] = rule['service']

            if rule.get('origin_request'):
                ingress_entry['originRequest'] = rule['origin_request']

            config['ingress'].append(ingress_entry)

        # Ensure catch-all rule exists at the end
        has_catch_all = any(
            not r.get('hostname') for r in config['ingress']
        )
        if not has_catch_all:
            config['ingress'].append({'service': 'http_status:404'})

        return config

    def get_config_path(self, tunnel_name: str) -> str:
        """Get the config file path for a tunnel"""
        return str(self.cloudflared_dir / f"config-{tunnel_name}.yml")

    # ==================== Cloudflare API Operations ====================

    async def api_list_tunnels(
        self,
        api_token: str,
        account_id: str
    ) -> Tuple[bool, List[Dict[str, Any]]]:
        """List tunnels via Cloudflare API"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"https://api.cloudflare.com/client/v4/accounts/{account_id}/cfd_tunnel",
                    headers={"Authorization": f"Bearer {api_token}"},
                    timeout=30
                )
                data = response.json()
                if data.get('success'):
                    return True, data.get('result', [])
                errors = data.get('errors', [])
                return False, errors
        except Exception as e:
            return False, [{"message": str(e)}]

    async def api_get_tunnel_config(
        self,
        api_token: str,
        account_id: str,
        tunnel_id: str
    ) -> Tuple[bool, Dict[str, Any]]:
        """Get tunnel configuration from Cloudflare API"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"https://api.cloudflare.com/client/v4/accounts/{account_id}/cfd_tunnel/{tunnel_id}/configurations",
                    headers={"Authorization": f"Bearer {api_token}"},
                    timeout=30
                )
                data = response.json()
                if data.get('success'):
                    return True, data.get('result', {})
                return False, data.get('errors', [])
        except Exception as e:
            return False, {"error": str(e)}

    async def api_update_tunnel_config(
        self,
        api_token: str,
        account_id: str,
        tunnel_id: str,
        config: Dict[str, Any]
    ) -> Tuple[bool, str]:
        """Update tunnel configuration via Cloudflare API"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.put(
                    f"https://api.cloudflare.com/client/v4/accounts/{account_id}/cfd_tunnel/{tunnel_id}/configurations",
                    headers={"Authorization": f"Bearer {api_token}"},
                    json={"config": config},
                    timeout=30
                )
                data = response.json()
                if data.get('success'):
                    return True, "Configuration synced to Cloudflare"
                errors = data.get('errors', [])
                error_msg = errors[0].get('message', 'Unknown error') if errors else 'Unknown error'
                return False, error_msg
        except Exception as e:
            return False, str(e)

    async def api_create_dns_record(
        self,
        api_token: str,
        zone_id: str,
        tunnel_id: str,
        hostname: str
    ) -> Tuple[bool, str]:
        """Create DNS CNAME record pointing to tunnel"""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"https://api.cloudflare.com/client/v4/zones/{zone_id}/dns_records",
                    headers={"Authorization": f"Bearer {api_token}"},
                    json={
                        "type": "CNAME",
                        "name": hostname,
                        "content": f"{tunnel_id}.cfargotunnel.com",
                        "proxied": True
                    },
                    timeout=30
                )
                data = response.json()
                if data.get('success'):
                    return True, "DNS record created"
                errors = data.get('errors', [])
                error_msg = errors[0].get('message', 'Unknown error') if errors else 'Unknown error'
                return False, error_msg
        except Exception as e:
            return False, str(e)

    # ==================== Helper Methods ====================

    def _parse_tunnel_id_from_output(self, output: str) -> Optional[str]:
        """Parse tunnel UUID from cloudflared output"""
        # Pattern: "Created tunnel <name> with id <uuid>"
        match = re.search(r'with id ([a-f0-9-]{36})', output, re.IGNORECASE)
        if match:
            return match.group(1)

        # Alternative pattern: just find UUID
        match = re.search(r'([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})', output, re.IGNORECASE)
        if match:
            return match.group(1)

        return None


# Singleton instance
cloudflare_service = CloudflareService()
