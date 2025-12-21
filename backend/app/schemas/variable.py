from pydantic import BaseModel, field_validator
from typing import Optional
from datetime import datetime
from enum import Enum


class VariableScopeEnum(str, Enum):
    GLOBAL = "global"
    INVENTORY = "inventory"
    PLAYBOOK = "playbook"


class VariableTypeEnum(str, Enum):
    PLAIN = "plain"
    SECRET = "secret"
    SSH_KEY = "ssh_key"


class VariableBase(BaseModel):
    name: str
    description: Optional[str] = None
    variable_type: VariableTypeEnum = VariableTypeEnum.PLAIN
    scope: VariableScopeEnum = VariableScopeEnum.GLOBAL
    inventory_id: Optional[int] = None
    playbook_id: Optional[int] = None


class VariableCreate(VariableBase):
    value: str

    @field_validator('name')
    @classmethod
    def validate_name(cls, v):
        # Allow alphanumeric, underscores, and dots (for nested vars like ansible_user)
        import re
        if not re.match(r'^[a-zA-Z_][a-zA-Z0-9_\.]*$', v):
            raise ValueError('Variable name must start with letter/underscore and contain only alphanumeric, underscores, or dots')
        return v


class VariableUpdate(BaseModel):
    name: Optional[str] = None
    value: Optional[str] = None
    description: Optional[str] = None


class VariableResponse(BaseModel):
    id: int
    name: str
    value: str
    description: Optional[str] = None
    variable_type: VariableTypeEnum
    is_encrypted: bool
    scope: VariableScopeEnum
    inventory_id: Optional[int] = None
    playbook_id: Optional[int] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None

    class Config:
        from_attributes = True


class VariableListResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    variable_type: VariableTypeEnum
    is_encrypted: bool
    scope: VariableScopeEnum
    inventory_id: Optional[int] = None
    playbook_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class VariableDecryptedResponse(BaseModel):
    """Response with decrypted value - only for authorized access"""
    id: int
    name: str
    value: str
