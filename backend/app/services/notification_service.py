import httpx
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session
from app.models.notification import (
    NotificationSetting,
    Notification,
    NotificationType,
    NotificationEvent,
    NotificationStatus,
)
from app.models.job import Job, JobStatus
from app.models.user import User
from app.config import settings
import logging

logger = logging.getLogger(__name__)


class TelegramNotificationService:
    """Service for sending Telegram notifications"""

    TELEGRAM_API_URL = "https://api.telegram.org/bot{token}/sendMessage"

    @staticmethod
    async def send_message(
        bot_token: str,
        chat_id: str,
        message: str,
        parse_mode: str = "HTML"
    ) -> tuple[bool, Optional[str]]:
        """
        Send a message via Telegram Bot API

        Returns:
            tuple: (success: bool, error_message: Optional[str])
        """
        if not bot_token or not chat_id:
            return False, "Bot token or chat ID not configured"

        url = TelegramNotificationService.TELEGRAM_API_URL.format(token=bot_token)

        payload = {
            "chat_id": chat_id,
            "text": message,
            "parse_mode": parse_mode,
        }

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(url, json=payload, timeout=10.0)
                data = response.json()

                if response.status_code == 200 and data.get("ok"):
                    return True, None
                else:
                    error = data.get("description", "Unknown error")
                    logger.error(f"Telegram API error: {error}")
                    return False, error

        except httpx.TimeoutException:
            return False, "Request timeout"
        except Exception as e:
            logger.error(f"Failed to send Telegram message: {e}")
            return False, str(e)

    @staticmethod
    async def test_connection(bot_token: str, chat_id: str) -> tuple[bool, Optional[str]]:
        """Test Telegram connection by sending a test message"""
        message = "🔔 <b>Bunsible Test Notification</b>\n\nTelegram notifications are working!"
        return await TelegramNotificationService.send_message(bot_token, chat_id, message)


class NotificationService:
    """Main notification service that handles all notification types"""

    def __init__(self, db: Session):
        self.db = db

    async def notify_job_event(
        self,
        job: Job,
        event: NotificationEvent,
    ) -> list[Notification]:
        """
        Send notifications for a job event to all relevant users

        Returns:
            List of Notification records created
        """
        notifications = []

        # Get the user who created the job
        user = self.db.query(User).filter(User.id == job.created_by).first()
        if not user:
            return notifications

        # Get notification settings for the user
        setting = (
            self.db.query(NotificationSetting)
            .filter(NotificationSetting.user_id == user.id)
            .first()
        )

        if not setting or not setting.telegram_enabled:
            return notifications

        # Check if this event type should trigger notification
        should_notify = False
        if event == NotificationEvent.JOB_STARTED and setting.notify_on_start:
            should_notify = True
        elif event == NotificationEvent.JOB_COMPLETED and setting.notify_on_success:
            should_notify = True
        elif event == NotificationEvent.JOB_FAILED and setting.notify_on_failure:
            should_notify = True

        if not should_notify:
            return notifications

        # Build notification message
        message = self._build_job_message(job, event)
        title = self._build_job_title(job, event)

        # Determine bot token and chat ID
        bot_token = setting.telegram_bot_token or settings.TELEGRAM_BOT_TOKEN
        chat_id = setting.telegram_chat_id or settings.TELEGRAM_DEFAULT_CHAT_ID

        if not bot_token or not chat_id:
            logger.warning(f"Telegram not configured for user {user.id}")
            return notifications

        # Create notification record
        notification = Notification(
            user_id=user.id,
            job_id=job.id,
            notification_type=NotificationType.TELEGRAM,
            event=event,
            status=NotificationStatus.PENDING,
            recipient=chat_id,
            title=title,
            message=message,
        )
        self.db.add(notification)
        self.db.commit()
        self.db.refresh(notification)

        # Send notification
        success, error = await TelegramNotificationService.send_message(
            bot_token, chat_id, message
        )

        if success:
            notification.status = NotificationStatus.SENT
            notification.sent_at = datetime.utcnow()
        else:
            notification.status = NotificationStatus.FAILED
            notification.error_message = error

        self.db.commit()
        notifications.append(notification)

        return notifications

    def _build_job_title(self, job: Job, event: NotificationEvent) -> str:
        """Build notification title for job event"""
        status_emoji = {
            NotificationEvent.JOB_STARTED: "🚀",
            NotificationEvent.JOB_COMPLETED: "✅",
            NotificationEvent.JOB_FAILED: "❌",
        }
        emoji = status_emoji.get(event, "📋")

        status_text = {
            NotificationEvent.JOB_STARTED: "Started",
            NotificationEvent.JOB_COMPLETED: "Completed",
            NotificationEvent.JOB_FAILED: "Failed",
        }
        text = status_text.get(event, "Update")

        return f"{emoji} Job {text}: {job.name}"

    def _build_job_message(self, job: Job, event: NotificationEvent) -> str:
        """Build notification message for job event"""
        status_emoji = {
            NotificationEvent.JOB_STARTED: "🚀",
            NotificationEvent.JOB_COMPLETED: "✅",
            NotificationEvent.JOB_FAILED: "❌",
        }
        emoji = status_emoji.get(event, "📋")

        status_text = {
            NotificationEvent.JOB_STARTED: "Started",
            NotificationEvent.JOB_COMPLETED: "Completed Successfully",
            NotificationEvent.JOB_FAILED: "Failed",
        }
        text = status_text.get(event, "Update")

        message_lines = [
            f"{emoji} <b>Bunsible Job {text}</b>",
            "",
            f"📌 <b>Job:</b> {job.name}",
            f"🆔 <b>ID:</b> #{job.id}",
        ]

        if job.started_at:
            message_lines.append(f"⏱️ <b>Started:</b> {job.started_at.strftime('%Y-%m-%d %H:%M:%S')}")

        if job.finished_at and event != NotificationEvent.JOB_STARTED:
            message_lines.append(f"⏱️ <b>Finished:</b> {job.finished_at.strftime('%Y-%m-%d %H:%M:%S')}")

            # Calculate duration
            if job.started_at:
                duration = job.finished_at - job.started_at
                message_lines.append(f"⏳ <b>Duration:</b> {duration}")

        if job.limit_hosts:
            message_lines.append(f"🖥️ <b>Hosts:</b> {job.limit_hosts}")

        return "\n".join(message_lines)

    async def notify_schedule_triggered(self, job: Job) -> list[Notification]:
        """Send notification when a scheduled job is triggered"""
        return await self.notify_job_event(job, NotificationEvent.SCHEDULE_TRIGGERED)

    def get_user_settings(self, user_id: int) -> Optional[NotificationSetting]:
        """Get notification settings for a user"""
        return (
            self.db.query(NotificationSetting)
            .filter(NotificationSetting.user_id == user_id)
            .first()
        )

    def update_user_settings(
        self,
        user_id: int,
        telegram_enabled: bool = False,
        telegram_chat_id: Optional[str] = None,
        telegram_bot_token: Optional[str] = None,
        notify_on_start: bool = False,
        notify_on_success: bool = True,
        notify_on_failure: bool = True,
        notify_schedule: bool = True,
    ) -> NotificationSetting:
        """Update or create notification settings for a user"""
        setting = self.get_user_settings(user_id)

        if not setting:
            setting = NotificationSetting(user_id=user_id)
            self.db.add(setting)

        setting.telegram_enabled = telegram_enabled
        setting.telegram_chat_id = telegram_chat_id
        setting.telegram_bot_token = telegram_bot_token
        setting.notify_on_start = notify_on_start
        setting.notify_on_success = notify_on_success
        setting.notify_on_failure = notify_on_failure
        setting.notify_schedule = notify_schedule

        self.db.commit()
        self.db.refresh(setting)
        return setting

    def get_notification_history(
        self,
        user_id: int,
        limit: int = 50,
        offset: int = 0,
    ) -> list[Notification]:
        """Get notification history for a user"""
        return (
            self.db.query(Notification)
            .filter(Notification.user_id == user_id)
            .order_by(Notification.created_at.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )
