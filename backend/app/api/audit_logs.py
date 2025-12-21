import json
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.database import get_db
from app.models.user import User, UserRole
from app.models.audit_log import AuditLog, AuditAction
from app.schemas.audit_log import AuditLogResponse, AuditLogListResponse
from app.utils.auth import get_current_active_user, require_role

router = APIRouter()


@router.get("", response_model=List[AuditLogListResponse])
async def list_audit_logs(
    user_id: Optional[int] = None,
    action: Optional[AuditAction] = None,
    resource_type: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    limit: int = 100,
    offset: int = 0,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """List audit logs (Admin only)"""
    query = db.query(AuditLog)

    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
    if action:
        query = query.filter(AuditLog.action == action)
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if status_filter:
        query = query.filter(AuditLog.status == status_filter)
    if start_date:
        query = query.filter(AuditLog.created_at >= start_date)
    if end_date:
        query = query.filter(AuditLog.created_at <= end_date)

    logs = query.order_by(AuditLog.created_at.desc()).offset(offset).limit(limit).all()

    # Add username to response
    result = []
    for log in logs:
        log_data = AuditLogListResponse(
            id=log.id,
            username=log.user.username if log.user else None,
            action=log.action,
            resource_type=log.resource_type,
            resource_name=log.resource_name,
            status=log.status,
            created_at=log.created_at,
        )
        result.append(log_data)

    return result


@router.get("/stats")
async def get_audit_stats(
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Get audit log statistics"""
    total = db.query(AuditLog).count()

    # Count by action
    action_counts = {}
    for action in AuditAction:
        count = db.query(AuditLog).filter(AuditLog.action == action).count()
        action_counts[action.value] = count

    # Count by resource type
    resource_types = db.query(AuditLog.resource_type).distinct().all()
    resource_counts = {}
    for (resource_type,) in resource_types:
        count = db.query(AuditLog).filter(AuditLog.resource_type == resource_type).count()
        resource_counts[resource_type] = count

    # Count by status
    success_count = db.query(AuditLog).filter(AuditLog.status == "success").count()
    failure_count = db.query(AuditLog).filter(AuditLog.status == "failure").count()

    return {
        "total": total,
        "by_action": action_counts,
        "by_resource": resource_counts,
        "by_status": {
            "success": success_count,
            "failure": failure_count,
        },
    }


@router.get("/actions")
async def get_audit_actions(
    current_user: User = Depends(require_role([UserRole.ADMIN])),
):
    """Get list of available audit actions"""
    return [action.value for action in AuditAction]


@router.get("/resource-types")
async def get_resource_types(
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Get list of resource types that have been logged"""
    resource_types = db.query(AuditLog.resource_type).distinct().all()
    return [rt[0] for rt in resource_types]


@router.get("/{log_id}", response_model=AuditLogResponse)
async def get_audit_log(
    log_id: int,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Get audit log by ID (Admin only)"""
    log = db.query(AuditLog).filter(AuditLog.id == log_id).first()
    if not log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Audit log not found"
        )

    return AuditLogResponse(
        id=log.id,
        user_id=log.user_id,
        username=log.user.username if log.user else None,
        action=log.action,
        resource_type=log.resource_type,
        resource_id=log.resource_id,
        resource_name=log.resource_name,
        details=json.loads(log.details) if log.details else None,
        ip_address=log.ip_address,
        user_agent=log.user_agent,
        status=log.status,
        error_message=log.error_message,
        created_at=log.created_at,
    )
