from pydantic import BaseModel
from typing import Optional, Dict, Any, List
from datetime import datetime
from app.models.job import JobStatus


class JobCreate(BaseModel):
    name: Optional[str] = None
    playbook_id: int
    inventory_id: int
    extra_vars: Optional[Dict[str, Any]] = None
    limit_hosts: Optional[str] = None
    tags: Optional[str] = None
    skip_tags: Optional[str] = None
    verbosity: int = 0
    forks: int = 5
    check_mode: bool = False
    diff_mode: bool = False


class JobResponse(BaseModel):
    id: int
    name: Optional[str] = None
    playbook_id: int
    inventory_id: int
    status: JobStatus
    extra_vars: Optional[Dict[str, Any]] = None
    limit_hosts: Optional[str] = None
    tags: Optional[str] = None
    skip_tags: Optional[str] = None
    verbosity: int
    forks: int
    check_mode: int
    diff_mode: int
    runner_ident: Optional[str] = None
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    created_at: datetime
    created_by: Optional[int] = None
    schedule_id: Optional[int] = None

    class Config:
        from_attributes = True


class JobLogResponse(BaseModel):
    id: int
    job_id: int
    event_type: Optional[str] = None
    event_data: Optional[Dict[str, Any]] = None
    host: Optional[str] = None
    task: Optional[str] = None
    output: Optional[str] = None
    timestamp: datetime

    class Config:
        from_attributes = True


class JobListResponse(BaseModel):
    id: int
    name: Optional[str] = None
    status: JobStatus
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class JobStatsResponse(BaseModel):
    total: int
    pending: int
    running: int
    successful: int
    failed: int
    canceled: int
