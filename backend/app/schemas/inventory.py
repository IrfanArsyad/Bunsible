from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime


class HostGroupBase(BaseModel):
    name: str
    description: Optional[str] = None
    variables: Optional[Dict[str, Any]] = None


class HostGroupCreate(HostGroupBase):
    parent_id: Optional[int] = None


class HostGroupUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    variables: Optional[Dict[str, Any]] = None
    parent_id: Optional[int] = None


class HostGroupResponse(HostGroupBase):
    id: int
    inventory_id: int
    parent_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class HostBase(BaseModel):
    hostname: str
    ip_address: Optional[str] = None
    port: int = 22
    ansible_user: Optional[str] = None
    description: Optional[str] = None
    variables: Optional[Dict[str, Any]] = None


class HostCreate(HostBase):
    group_ids: Optional[List[int]] = None
    ansible_ssh_private_key: Optional[str] = None


class HostUpdate(BaseModel):
    hostname: Optional[str] = None
    ip_address: Optional[str] = None
    port: Optional[int] = None
    ansible_user: Optional[str] = None
    ansible_ssh_private_key: Optional[str] = None
    description: Optional[str] = None
    variables: Optional[Dict[str, Any]] = None
    group_ids: Optional[List[int]] = None


class HostResponse(HostBase):
    id: int
    inventory_id: int
    groups: List[HostGroupResponse] = []
    created_at: datetime

    class Config:
        from_attributes = True


class InventoryBase(BaseModel):
    name: str
    description: Optional[str] = None


class InventoryCreate(InventoryBase):
    pass


class InventoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class InventoryResponse(InventoryBase):
    id: int
    file_path: Optional[str] = None
    created_at: datetime
    created_by: Optional[int] = None
    hosts: List[HostResponse] = []
    groups: List[HostGroupResponse] = []

    class Config:
        from_attributes = True


class InventoryListResponse(InventoryBase):
    id: int
    host_count: int = 0
    group_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True
