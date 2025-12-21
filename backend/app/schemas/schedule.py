from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime


class ScheduleBase(BaseModel):
    name: str
    description: Optional[str] = None
    cron_expression: str
    extra_vars: Optional[Dict[str, Any]] = None
    limit_hosts: Optional[str] = None
    tags: Optional[str] = None
    skip_tags: Optional[str] = None
    verbosity: int = 0


class ScheduleCreate(ScheduleBase):
    playbook_id: int
    inventory_id: int


class ScheduleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    cron_expression: Optional[str] = None
    playbook_id: Optional[int] = None
    inventory_id: Optional[int] = None
    is_active: Optional[bool] = None
    extra_vars: Optional[Dict[str, Any]] = None
    limit_hosts: Optional[str] = None
    tags: Optional[str] = None
    skip_tags: Optional[str] = None
    verbosity: Optional[int] = None


class ScheduleResponse(ScheduleBase):
    id: int
    playbook_id: int
    inventory_id: int
    is_active: bool
    next_run: Optional[datetime] = None
    last_run: Optional[datetime] = None
    run_count: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None

    class Config:
        from_attributes = True
