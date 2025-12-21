from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class JobStatus(str, enum.Enum):
    PENDING = "pending"
    RUNNING = "running"
    SUCCESSFUL = "successful"
    FAILED = "failed"
    CANCELED = "canceled"


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200))
    playbook_id = Column(Integer, ForeignKey("playbooks.id"))
    inventory_id = Column(Integer, ForeignKey("inventories.id"))
    status = Column(Enum(JobStatus), default=JobStatus.PENDING, nullable=False)
    extra_vars = Column(Text)  # JSON string of extra variables
    limit_hosts = Column(String(500))  # Limit to specific hosts
    tags = Column(String(500))  # Ansible tags
    skip_tags = Column(String(500))  # Ansible skip tags
    verbosity = Column(Integer, default=0)  # -v, -vv, -vvv
    forks = Column(Integer, default=5)
    check_mode = Column(Integer, default=0)  # Dry run
    diff_mode = Column(Integer, default=0)  # Show diff
    runner_ident = Column(String(100))  # ansible-runner identifier
    artifact_dir = Column(String(500))  # Path to artifacts
    started_at = Column(DateTime(timezone=True))
    finished_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))
    schedule_id = Column(Integer, ForeignKey("schedules.id"))

    # Relationships
    logs = relationship("JobLog", back_populates="job", cascade="all, delete-orphan")


class JobLog(Base):
    __tablename__ = "job_logs"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False)
    event_type = Column(String(50))  # playbook_on_start, runner_on_ok, etc.
    event_data = Column(Text)  # JSON string of event data
    host = Column(String(255))
    task = Column(String(500))
    output = Column(Text)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    job = relationship("Job", back_populates="logs")
