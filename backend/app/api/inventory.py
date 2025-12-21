import json
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Request, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models.user import User, UserRole
from app.models.inventory import Inventory, Host, HostGroup, HostFacts
from app.schemas.inventory import (
    InventoryCreate, InventoryUpdate, InventoryResponse, InventoryListResponse,
    HostCreate, HostUpdate, HostResponse,
    HostGroupCreate, HostGroupUpdate, HostGroupResponse,
)
from app.utils.auth import get_current_active_user, require_role
from app.utils.file_manager import FileManager
from app.config import settings
from app.services.audit_service import AuditService

router = APIRouter()


# Inventory CRUD
@router.get("", response_model=List[InventoryListResponse])
async def list_inventories(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all inventories"""
    inventories = db.query(Inventory).all()
    result = []
    for inv in inventories:
        result.append(InventoryListResponse(
            id=inv.id,
            name=inv.name,
            description=inv.description,
            host_count=len(inv.hosts),
            group_count=len(inv.groups),
            created_at=inv.created_at,
        ))
    return result


@router.post("", response_model=InventoryResponse)
async def create_inventory(
    inventory_data: InventoryCreate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Create a new inventory"""
    if db.query(Inventory).filter(Inventory.name == inventory_data.name).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inventory with this name already exists"
        )

    inventory = Inventory(
        name=inventory_data.name,
        description=inventory_data.description,
        created_by=current_user.id,
    )
    db.add(inventory)
    db.commit()
    db.refresh(inventory)

    AuditService.log_create(
        db=db,
        resource_type="inventory",
        resource_id=inventory.id,
        resource_name=inventory.name,
        user_id=current_user.id,
        request=request,
    )

    return inventory


@router.get("/{inventory_id}", response_model=InventoryResponse)
async def get_inventory(
    inventory_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get inventory by ID"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )
    return inventory


@router.put("/{inventory_id}", response_model=InventoryResponse)
async def update_inventory(
    inventory_id: int,
    inventory_data: InventoryUpdate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Update an inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    changes = {}
    if inventory_data.name:
        existing = db.query(Inventory).filter(
            Inventory.name == inventory_data.name,
            Inventory.id != inventory_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Inventory with this name already exists"
            )
        changes["name"] = {"from": inventory.name, "to": inventory_data.name}
        inventory.name = inventory_data.name

    if inventory_data.description is not None:
        changes["description"] = {"from": inventory.description, "to": inventory_data.description}
        inventory.description = inventory_data.description

    db.commit()
    db.refresh(inventory)

    AuditService.log_update(
        db=db,
        resource_type="inventory",
        resource_id=inventory.id,
        resource_name=inventory.name,
        user_id=current_user.id,
        details=changes,
        request=request,
    )

    return inventory


@router.delete("/{inventory_id}")
async def delete_inventory(
    inventory_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Delete an inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    inventory_name = inventory.name

    # Delete inventory file if exists
    inventory_file = settings.INVENTORIES_DIR / f"{inventory.name}.yml"
    FileManager.delete_file(inventory_file)

    db.delete(inventory)
    db.commit()

    AuditService.log_delete(
        db=db,
        resource_type="inventory",
        resource_id=inventory_id,
        resource_name=inventory_name,
        user_id=current_user.id,
        request=request,
    )

    return {"message": "Inventory deleted successfully"}


@router.get("/{inventory_id}/export")
async def export_inventory(
    inventory_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Export inventory as YAML"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    hosts = [
        {
            "hostname": h.hostname,
            "ip_address": h.ip_address,
            "port": h.port,
            "ansible_user": h.ansible_user,
            "variables": h.variables,
        }
        for h in inventory.hosts
    ]

    groups = [
        {
            "name": g.name,
            "variables": g.variables,
            "hosts": [{"hostname": h.hostname} for h in g.hosts],
        }
        for g in inventory.groups
    ]

    content = FileManager.generate_inventory_file(hosts, groups, inventory.name)
    return {"content": content, "filename": f"{inventory.name}.yml"}


# Host CRUD
@router.get("/{inventory_id}/hosts", response_model=List[HostResponse])
async def list_hosts(
    inventory_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all hosts in an inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )
    return inventory.hosts


@router.post("/{inventory_id}/hosts", response_model=HostResponse)
async def create_host(
    inventory_id: int,
    host_data: HostCreate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Add a host to an inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    variables_json = None
    if host_data.variables:
        variables_json = json.dumps(host_data.variables)

    host = Host(
        hostname=host_data.hostname,
        ip_address=host_data.ip_address,
        port=host_data.port,
        ansible_user=host_data.ansible_user,
        ansible_ssh_private_key=host_data.ansible_ssh_private_key,
        description=host_data.description,
        variables=variables_json,
        inventory_id=inventory_id,
    )

    # Add to groups
    if host_data.group_ids:
        groups = db.query(HostGroup).filter(
            HostGroup.id.in_(host_data.group_ids),
            HostGroup.inventory_id == inventory_id
        ).all()
        host.groups = groups

    db.add(host)
    db.commit()
    db.refresh(host)
    return host


@router.put("/{inventory_id}/hosts/{host_id}", response_model=HostResponse)
async def update_host(
    inventory_id: int,
    host_id: int,
    host_data: HostUpdate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Update a host"""
    host = db.query(Host).filter(
        Host.id == host_id,
        Host.inventory_id == inventory_id
    ).first()
    if not host:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Host not found"
        )

    if host_data.hostname:
        host.hostname = host_data.hostname
    if host_data.ip_address is not None:
        host.ip_address = host_data.ip_address
    if host_data.port is not None:
        host.port = host_data.port
    if host_data.ansible_user is not None:
        host.ansible_user = host_data.ansible_user
    if host_data.ansible_ssh_private_key is not None:
        host.ansible_ssh_private_key = host_data.ansible_ssh_private_key
    if host_data.description is not None:
        host.description = host_data.description
    if host_data.variables is not None:
        host.variables = json.dumps(host_data.variables)
    if host_data.group_ids is not None:
        groups = db.query(HostGroup).filter(
            HostGroup.id.in_(host_data.group_ids),
            HostGroup.inventory_id == inventory_id
        ).all()
        host.groups = groups

    db.commit()
    db.refresh(host)
    return host


@router.delete("/{inventory_id}/hosts/{host_id}")
async def delete_host(
    inventory_id: int,
    host_id: int,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Delete a host"""
    host = db.query(Host).filter(
        Host.id == host_id,
        Host.inventory_id == inventory_id
    ).first()
    if not host:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Host not found"
        )

    db.delete(host)
    db.commit()
    return {"message": "Host deleted successfully"}


# Group CRUD
@router.get("/{inventory_id}/groups", response_model=List[HostGroupResponse])
async def list_groups(
    inventory_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all groups in an inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )
    return inventory.groups


@router.post("/{inventory_id}/groups", response_model=HostGroupResponse)
async def create_group(
    inventory_id: int,
    group_data: HostGroupCreate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Create a group in an inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    variables_json = None
    if group_data.variables:
        variables_json = json.dumps(group_data.variables)

    group = HostGroup(
        name=group_data.name,
        description=group_data.description,
        variables=variables_json,
        inventory_id=inventory_id,
        parent_id=group_data.parent_id,
    )
    db.add(group)
    db.commit()
    db.refresh(group)
    return group


@router.put("/{inventory_id}/groups/{group_id}", response_model=HostGroupResponse)
async def update_group(
    inventory_id: int,
    group_id: int,
    group_data: HostGroupUpdate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Update a group"""
    group = db.query(HostGroup).filter(
        HostGroup.id == group_id,
        HostGroup.inventory_id == inventory_id
    ).first()
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Group not found"
        )

    if group_data.name:
        group.name = group_data.name
    if group_data.description is not None:
        group.description = group_data.description
    if group_data.variables is not None:
        group.variables = json.dumps(group_data.variables)
    if group_data.parent_id is not None:
        group.parent_id = group_data.parent_id

    db.commit()
    db.refresh(group)
    return group


@router.delete("/{inventory_id}/groups/{group_id}")
async def delete_group(
    inventory_id: int,
    group_id: int,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Delete a group"""
    group = db.query(HostGroup).filter(
        HostGroup.id == group_id,
        HostGroup.inventory_id == inventory_id
    ).first()
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Group not found"
        )

    db.delete(group)
    db.commit()
    return {"message": "Group deleted successfully"}


# Host Facts endpoints
@router.get("/{inventory_id}/hosts/{host_id}/facts")
async def get_host_facts(
    inventory_id: int,
    host_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get cached facts for a host"""
    host = db.query(Host).filter(
        Host.id == host_id,
        Host.inventory_id == inventory_id
    ).first()
    if not host:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Host not found"
        )

    facts_record = db.query(HostFacts).filter(
        HostFacts.host_id == host_id
    ).first()

    if not facts_record:
        return {
            "host_id": host_id,
            "hostname": host.hostname,
            "facts": None,
            "status": "never_gathered",
            "gathered_at": None,
            "error_message": None
        }

    facts = None
    if facts_record.facts_data:
        try:
            facts = json.loads(facts_record.facts_data)
        except json.JSONDecodeError:
            facts = None

    return {
        "host_id": host_id,
        "hostname": host.hostname,
        "facts": facts,
        "status": facts_record.gather_status,
        "gathered_at": facts_record.gathered_at,
        "error_message": facts_record.error_message
    }


@router.post("/{inventory_id}/hosts/{host_id}/facts/refresh")
async def refresh_host_facts(
    inventory_id: int,
    host_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Trigger facts gathering for a host"""
    host = db.query(Host).filter(
        Host.id == host_id,
        Host.inventory_id == inventory_id
    ).first()
    if not host:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Host not found"
        )

    from app.services.facts_service import FactsService

    def gather_facts_task():
        from app.database import SessionLocal
        task_db = SessionLocal()
        try:
            facts_service = FactsService(task_db)
            facts_service.gather_facts(host_id)
        finally:
            task_db.close()

    background_tasks.add_task(gather_facts_task)

    return {"message": "Facts gathering started", "host_id": host_id, "hostname": host.hostname}


@router.post("/{inventory_id}/facts/refresh-all")
async def refresh_inventory_facts(
    inventory_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Trigger facts gathering for all hosts in inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    from app.services.facts_service import FactsService

    def gather_all_facts():
        from app.database import SessionLocal
        task_db = SessionLocal()
        try:
            facts_service = FactsService(task_db)
            facts_service.gather_inventory_facts(inventory_id)
        finally:
            task_db.close()

    background_tasks.add_task(gather_all_facts)

    return {
        "message": "Facts gathering started for all hosts",
        "inventory_id": inventory_id,
        "host_count": len(inventory.hosts)
    }


@router.get("/{inventory_id}/facts/status")
async def get_inventory_facts_status(
    inventory_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get facts status for all hosts in inventory"""
    inventory = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not inventory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory not found"
        )

    result = []
    for host in inventory.hosts:
        facts_record = db.query(HostFacts).filter(
            HostFacts.host_id == host.id
        ).first()

        if facts_record:
            result.append({
                "host_id": host.id,
                "hostname": host.hostname,
                "status": facts_record.gather_status,
                "gathered_at": facts_record.gathered_at,
                "error_message": facts_record.error_message
            })
        else:
            result.append({
                "host_id": host.id,
                "hostname": host.hostname,
                "status": "never_gathered",
                "gathered_at": None,
                "error_message": None
            })

    return result
