from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.models.notification import NotificationType, NotificationEvent, NotificationStatus


class NotificationSettingBase(BaseModel):
    telegram_enabled: bool = False
    telegram_chat_id: Optional[str] = None
    telegram_bot_token: Optional[str] = None
    notify_on_start: bool = False
    notify_on_success: bool = True
    notify_on_failure: bool = True
    notify_schedule: bool = True


class NotificationSettingUpdate(NotificationSettingBase):
    pass


class NotificationSettingResponse(NotificationSettingBase):
    id: int
    user_id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    job_id: Optional[int] = None
    notification_type: NotificationType
    event: NotificationEvent
    status: NotificationStatus
    recipient: Optional[str] = None
    title: Optional[str] = None
    message: Optional[str] = None
    error_message: Optional[str] = None
    created_at: Optional[datetime] = None
    sent_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NotificationListResponse(BaseModel):
    total: int
    notifications: list[NotificationResponse]


class TelegramTestRequest(BaseModel):
    bot_token: str
    chat_id: str


class TelegramTestResponse(BaseModel):
    success: bool
    message: str
