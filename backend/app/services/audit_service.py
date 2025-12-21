import json
from typing import Optional, Any, Dict
from sqlalchemy.orm import Session
from fastapi import Request
from app.models.audit_log import AuditLog, AuditAction


class AuditService:
    """Service for logging audit events."""

    @staticmethod
    def log(
        db: Session,
        action: AuditAction,
        resource_type: str,
        user_id: Optional[int] = None,
        resource_id: Optional[int] = None,
        resource_name: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        request: Optional[Request] = None,
        status: str = "success",
        error_message: Optional[str] = None,
    ) -> AuditLog:
        """
        Log an audit event.

        Args:
            db: Database session
            action: The action performed (create, update, delete, etc.)
            resource_type: Type of resource (job, inventory, playbook, etc.)
            user_id: ID of the user who performed the action
            resource_id: ID of the affected resource
            resource_name: Name of the affected resource
            details: Additional details as a dictionary
            request: FastAPI request object for IP/user-agent extraction
            status: "success" or "failure"
            error_message: Error message if status is "failure"

        Returns:
            The created AuditLog entry
        """
        ip_address = None
        user_agent = None

        if request:
            # Get client IP (handle proxies)
            forwarded = request.headers.get("X-Forwarded-For")
            if forwarded:
                ip_address = forwarded.split(",")[0].strip()
            else:
                ip_address = request.client.host if request.client else None

            user_agent = request.headers.get("User-Agent", "")[:500]

        audit_log = AuditLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            resource_name=resource_name,
            details=json.dumps(details) if details else None,
            ip_address=ip_address,
            user_agent=user_agent,
            status=status,
            error_message=error_message,
        )

        db.add(audit_log)
        db.commit()
        db.refresh(audit_log)

        return audit_log

    @staticmethod
    def log_login(
        db: Session,
        user_id: int,
        username: str,
        request: Optional[Request] = None,
        success: bool = True,
        error_message: Optional[str] = None,
    ) -> AuditLog:
        """Log a login attempt."""
        return AuditService.log(
            db=db,
            action=AuditAction.LOGIN,
            resource_type="auth",
            user_id=user_id if success else None,
            resource_name=username,
            request=request,
            status="success" if success else "failure",
            error_message=error_message,
        )

    @staticmethod
    def log_logout(
        db: Session,
        user_id: int,
        username: str,
        request: Optional[Request] = None,
    ) -> AuditLog:
        """Log a logout event."""
        return AuditService.log(
            db=db,
            action=AuditAction.LOGOUT,
            resource_type="auth",
            user_id=user_id,
            resource_name=username,
            request=request,
        )

    @staticmethod
    def log_create(
        db: Session,
        resource_type: str,
        resource_id: int,
        resource_name: str,
        user_id: int,
        details: Optional[Dict[str, Any]] = None,
        request: Optional[Request] = None,
    ) -> AuditLog:
        """Log a resource creation."""
        return AuditService.log(
            db=db,
            action=AuditAction.CREATE,
            resource_type=resource_type,
            user_id=user_id,
            resource_id=resource_id,
            resource_name=resource_name,
            details=details,
            request=request,
        )

    @staticmethod
    def log_update(
        db: Session,
        resource_type: str,
        resource_id: int,
        resource_name: str,
        user_id: int,
        details: Optional[Dict[str, Any]] = None,
        request: Optional[Request] = None,
    ) -> AuditLog:
        """Log a resource update."""
        return AuditService.log(
            db=db,
            action=AuditAction.UPDATE,
            resource_type=resource_type,
            user_id=user_id,
            resource_id=resource_id,
            resource_name=resource_name,
            details=details,
            request=request,
        )

    @staticmethod
    def log_delete(
        db: Session,
        resource_type: str,
        resource_id: int,
        resource_name: str,
        user_id: int,
        request: Optional[Request] = None,
    ) -> AuditLog:
        """Log a resource deletion."""
        return AuditService.log(
            db=db,
            action=AuditAction.DELETE,
            resource_type=resource_type,
            user_id=user_id,
            resource_id=resource_id,
            resource_name=resource_name,
            request=request,
        )

    @staticmethod
    def log_run(
        db: Session,
        resource_type: str,
        resource_id: int,
        resource_name: str,
        user_id: int,
        details: Optional[Dict[str, Any]] = None,
        request: Optional[Request] = None,
    ) -> AuditLog:
        """Log a job/task run."""
        return AuditService.log(
            db=db,
            action=AuditAction.RUN,
            resource_type=resource_type,
            user_id=user_id,
            resource_id=resource_id,
            resource_name=resource_name,
            details=details,
            request=request,
        )

    @staticmethod
    def log_cancel(
        db: Session,
        resource_type: str,
        resource_id: int,
        resource_name: str,
        user_id: int,
        request: Optional[Request] = None,
    ) -> AuditLog:
        """Log a job/task cancellation."""
        return AuditService.log(
            db=db,
            action=AuditAction.CANCEL,
            resource_type=resource_type,
            user_id=user_id,
            resource_id=resource_id,
            resource_name=resource_name,
            request=request,
        )
