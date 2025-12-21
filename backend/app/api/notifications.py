from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.notification import Notification, NotificationSetting
from app.schemas.notification import (
    NotificationSettingUpdate,
    NotificationSettingResponse,
    NotificationResponse,
    NotificationListResponse,
    TelegramTestRequest,
    TelegramTestResponse,
)
from app.services.notification_service import (
    NotificationService,
    TelegramNotificationService,
)
from app.utils.auth import get_current_active_user
from app.config import settings

router = APIRouter()


@router.get("/settings", response_model=NotificationSettingResponse)
async def get_notification_settings(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get current user's notification settings"""
    service = NotificationService(db)
    setting = service.get_user_settings(current_user.id)

    if not setting:
        # Return default settings if none exist
        setting = NotificationSetting(
            id=0,
            user_id=current_user.id,
            telegram_enabled=False,
            telegram_chat_id=None,
            telegram_bot_token=None,
            notify_on_start=False,
            notify_on_success=True,
            notify_on_failure=True,
            notify_schedule=True,
        )

    return setting


@router.put("/settings", response_model=NotificationSettingResponse)
async def update_notification_settings(
    settings_data: NotificationSettingUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Update current user's notification settings"""
    service = NotificationService(db)
    setting = service.update_user_settings(
        user_id=current_user.id,
        telegram_enabled=settings_data.telegram_enabled,
        telegram_chat_id=settings_data.telegram_chat_id,
        telegram_bot_token=settings_data.telegram_bot_token,
        notify_on_start=settings_data.notify_on_start,
        notify_on_success=settings_data.notify_on_success,
        notify_on_failure=settings_data.notify_on_failure,
        notify_schedule=settings_data.notify_schedule,
    )
    return setting


@router.post("/test-telegram", response_model=TelegramTestResponse)
async def test_telegram_notification(
    test_data: TelegramTestRequest,
    current_user: User = Depends(get_current_active_user),
):
    """Test Telegram notification with provided credentials"""
    bot_token = test_data.bot_token or settings.TELEGRAM_BOT_TOKEN
    chat_id = test_data.chat_id or settings.TELEGRAM_DEFAULT_CHAT_ID

    if not bot_token:
        return TelegramTestResponse(
            success=False,
            message="Bot token is required"
        )

    if not chat_id:
        return TelegramTestResponse(
            success=False,
            message="Chat ID is required"
        )

    success, error = await TelegramNotificationService.test_connection(
        bot_token, chat_id
    )

    if success:
        return TelegramTestResponse(
            success=True,
            message="Test notification sent successfully!"
        )
    else:
        return TelegramTestResponse(
            success=False,
            message=f"Failed to send: {error}"
        )


@router.get("/history", response_model=NotificationListResponse)
async def get_notification_history(
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get notification history for current user"""
    service = NotificationService(db)
    notifications = service.get_notification_history(
        user_id=current_user.id,
        limit=limit,
        offset=offset,
    )

    # Get total count
    total = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .count()
    )

    return NotificationListResponse(
        total=total,
        notifications=notifications,
    )


@router.get("/global-config")
async def get_global_config(
    current_user: User = Depends(get_current_active_user),
):
    """Get global notification configuration (shows if defaults are configured)"""
    return {
        "telegram_bot_configured": bool(settings.TELEGRAM_BOT_TOKEN),
        "telegram_default_chat_configured": bool(settings.TELEGRAM_DEFAULT_CHAT_ID),
    }
