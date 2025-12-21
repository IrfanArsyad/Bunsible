from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "Ansible Dashboard"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    # Security
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # Database
    DATABASE_URL: str = "sqlite:///./ansible_dashboard.db"

    # Paths
    BASE_DIR: Path = Path(__file__).resolve().parent.parent
    ANSIBLE_DATA_DIR: Path = BASE_DIR / "ansible_data"
    INVENTORIES_DIR: Path = ANSIBLE_DATA_DIR / "inventories"
    PLAYBOOKS_DIR: Path = ANSIBLE_DATA_DIR / "playbooks"
    ROLES_DIR: Path = ANSIBLE_DATA_DIR / "roles"
    GROUP_VARS_DIR: Path = ANSIBLE_DATA_DIR / "group_vars"
    HOST_VARS_DIR: Path = ANSIBLE_DATA_DIR / "host_vars"

    # Ansible Runner
    ANSIBLE_ARTIFACTS_DIR: Path = BASE_DIR / "artifacts"

    # Telegram Notification
    TELEGRAM_BOT_TOKEN: str = ""  # Default bot token (can be overridden per-user)
    TELEGRAM_DEFAULT_CHAT_ID: str = ""  # Default chat/group ID

    class Config:
        env_file = ".env"
        extra = "allow"


settings = Settings()

# Ensure directories exist
for directory in [
    settings.ANSIBLE_DATA_DIR,
    settings.INVENTORIES_DIR,
    settings.PLAYBOOKS_DIR,
    settings.ROLES_DIR,
    settings.GROUP_VARS_DIR,
    settings.HOST_VARS_DIR,
    settings.ANSIBLE_ARTIFACTS_DIR,
]:
    directory.mkdir(parents=True, exist_ok=True)
