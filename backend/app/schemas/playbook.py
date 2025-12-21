from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class PlaybookBase(BaseModel):
    name: str
    description: Optional[str] = None


class PlaybookCreate(PlaybookBase):
    content: str
    file_path: Optional[str] = None  # Will be auto-generated if not provided


class PlaybookUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    content: Optional[str] = None


class PlaybookResponse(PlaybookBase):
    id: int
    file_path: str
    content: Optional[str] = None
    is_valid: bool
    validation_error: Optional[str] = None
    version: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None

    class Config:
        from_attributes = True


class PlaybookListResponse(PlaybookBase):
    id: int
    file_path: str
    is_valid: bool
    version: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
