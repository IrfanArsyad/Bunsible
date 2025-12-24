from pydantic import BaseModel, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


class TunnelStatusEnum(str, Enum):
    UNKNOWN = "unknown"
    RUNNING = "running"
    STOPPED = "stopped"
    ERROR = "error"


# ==================== Ingress Rule Schemas ====================

class IngressRuleBase(BaseModel):
    hostname: Optional[str] = None
    path: Optional[str] = None
    service: str
    origin_request: Optional[Dict[str, Any]] = None


class IngressRuleCreate(IngressRuleBase):
    @field_validator('service')
    @classmethod
    def validate_service(cls, v):
        valid_prefixes = ('http://', 'https://', 'tcp://', 'unix:', 'ssh://', 'http_status:')
        if not v.startswith(valid_prefixes):
            raise ValueError('Service must be a valid URL (http://, https://, tcp://, unix:, ssh://, or http_status:)')
        return v


class IngressRuleUpdate(BaseModel):
    hostname: Optional[str] = None
    path: Optional[str] = None
    service: Optional[str] = None
    origin_request: Optional[Dict[str, Any]] = None
    priority: Optional[int] = None


class IngressRuleResponse(BaseModel):
    id: int
    tunnel_id: int
    priority: int
    hostname: Optional[str] = None
    path: Optional[str] = None
    service: str
    origin_request: Optional[Dict[str, Any]] = None
    is_catch_all: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ==================== Tunnel Schemas ====================

class TunnelBase(BaseModel):
    name: str

    @field_validator('name')
    @classmethod
    def validate_name(cls, v):
        import re
        if not re.match(r'^[a-zA-Z][a-zA-Z0-9_-]*$', v):
            raise ValueError('Tunnel name must start with letter and contain only alphanumeric, underscores, or hyphens')
        return v


class TunnelCreate(TunnelBase):
    pass


class TunnelUpdate(BaseModel):
    name: Optional[str] = None


class TunnelResponse(BaseModel):
    id: int
    tunnel_id: str
    name: str
    status: TunnelStatusEnum
    credentials_file: Optional[str] = None
    config_file: Optional[str] = None
    account_id: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    created_by: Optional[int] = None
    ingress_rules: List[IngressRuleResponse] = []

    class Config:
        from_attributes = True


class TunnelListResponse(BaseModel):
    id: int
    tunnel_id: str
    name: str
    status: TunnelStatusEnum
    ingress_count: int
    created_at: datetime

    class Config:
        from_attributes = True


# ==================== Config Schemas ====================

class TunnelConfigResponse(BaseModel):
    tunnel: str
    credentials_file: str
    ingress: List[Dict[str, Any]]
    raw_yaml: str


class ConfigValidationResponse(BaseModel):
    valid: bool
    message: str


# ==================== Cloudflare API Config Schemas ====================

class CloudflareAPIConfigCreate(BaseModel):
    api_token: str
    account_id: str
    zone_id: Optional[str] = None


class CloudflareAPIConfigUpdate(BaseModel):
    api_token: Optional[str] = None
    account_id: Optional[str] = None
    zone_id: Optional[str] = None


class CloudflareAPIConfigResponse(BaseModel):
    id: int
    account_id: str
    zone_id: Optional[str] = None
    is_configured: bool = True
    created_at: datetime

    class Config:
        from_attributes = True


# ==================== Service Control Schemas ====================

class ServiceActionResponse(BaseModel):
    success: bool
    message: str
    status: Optional[TunnelStatusEnum] = None


# ==================== Sync Schemas ====================

class CloudflareSyncResponse(BaseModel):
    success: bool
    message: str
    synced_rules: int = 0


# ==================== Status Schema ====================

class CloudflaredStatusResponse(BaseModel):
    installed: bool
    version: Optional[str] = None
    message: str
