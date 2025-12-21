from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Boolean
from sqlalchemy.sql import func
from app.database import Base


class Schedule(Base):
    __tablename__ = "schedules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    playbook_id = Column(Integer, ForeignKey("playbooks.id"), nullable=False)
    inventory_id = Column(Integer, ForeignKey("inventories.id"), nullable=False)
    cron_expression = Column(String(100))  # Cron format: minute hour day month weekday
    is_active = Column(Boolean, default=True)
    extra_vars = Column(Text)  # JSON string of extra variables
    limit_hosts = Column(String(500))
    tags = Column(String(500))
    skip_tags = Column(String(500))
    verbosity = Column(Integer, default=0)
    next_run = Column(DateTime(timezone=True))
    last_run = Column(DateTime(timezone=True))
    run_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))
