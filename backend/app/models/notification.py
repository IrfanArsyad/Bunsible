from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class NotificationType(str, enum.Enum):
    TELEGRAM = "telegram"


class NotificationEvent(str, enum.Enum):
    JOB_STARTED = "job_started"
    JOB_COMPLETED = "job_completed"
    JOB_FAILED = "job_failed"
    SCHEDULE_TRIGGERED = "schedule_triggered"


class NotificationStatus(str, enum.Enum):
    PENDING = "pending"
    SENT = "sent"
    FAILED = "failed"


class NotificationSetting(Base):
    """Stores notification settings per user"""
    __tablename__ = "notification_settings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Telegram settings
    telegram_enabled = Column(Boolean, default=False)
    telegram_chat_id = Column(String(100))  # Can be user ID or group ID
    telegram_bot_token = Column(String(255))  # Optional per-user bot token

    # Events to notify
    notify_on_start = Column(Boolean, default=False)
    notify_on_success = Column(Boolean, default=True)
    notify_on_failure = Column(Boolean, default=True)
    notify_schedule = Column(Boolean, default=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationship
    user = relationship("User", backref="notification_settings")


class Notification(Base):
    """Stores notification history"""
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=True)

    notification_type = Column(Enum(NotificationType), default=NotificationType.TELEGRAM)
    event = Column(Enum(NotificationEvent), nullable=False)
    status = Column(Enum(NotificationStatus), default=NotificationStatus.PENDING)

    recipient = Column(String(255))  # chat_id for telegram
    title = Column(String(255))
    message = Column(Text)
    error_message = Column(Text)  # If sending failed

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    sent_at = Column(DateTime(timezone=True))

    # Relationships
    user = relationship("User", backref="notifications")
    job = relationship("Job", backref="notifications")
