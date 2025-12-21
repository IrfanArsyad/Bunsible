from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class AuditAction(str, enum.Enum):
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"
    LOGIN = "login"
    LOGOUT = "logout"
    RUN = "run"
    CANCEL = "cancel"
    VIEW = "view"


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(Enum(AuditAction), nullable=False)
    resource_type = Column(String(50), nullable=False)  # job, inventory, playbook, user, schedule
    resource_id = Column(Integer, nullable=True)
    resource_name = Column(String(255))
    details = Column(Text)  # JSON string with additional details
    ip_address = Column(String(45))  # Supports IPv6
    user_agent = Column(String(500))
    status = Column(String(20), default="success")  # success, failure
    error_message = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    # Relationships
    user = relationship("User")
