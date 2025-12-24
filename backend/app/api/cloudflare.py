import json
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models.user import User, UserRole
from app.models.cloudflare_tunnel import (
    CloudflareTunnel,
    IngressRule,
    CloudflareAPIConfig,
    TunnelStatus
)
from app.schemas.cloudflare_tunnel import (
    TunnelCreate,
    TunnelResponse,
    TunnelListResponse,
    IngressRuleCreate,
    IngressRuleUpdate,
    IngressRuleResponse,
    CloudflareAPIConfigCreate,
    CloudflareAPIConfigResponse,
    TunnelConfigResponse,
    ServiceActionResponse,
    CloudflareSyncResponse,
    CloudflaredStatusResponse,
    ConfigValidationResponse,
)
from app.utils.auth import get_current_active_user, require_role
from app.services.cloudflare_service import cloudflare_service
from app.services.encryption_service import encryption_service
from app.services.audit_service import AuditService

router = APIRouter()


# ==================== System Status ====================

@router.get("/status", response_model=CloudflaredStatusResponse)
async def get_cloudflared_status(
    current_user: User = Depends(get_current_active_user)
):
    """Check if cloudflared is installed and get version"""
    installed, version = cloudflare_service.check_cloudflared_installed()
    return CloudflaredStatusResponse(
        installed=installed,
        version=version if installed else None,
        message=version
    )


# ==================== Tunnel Management ====================

@router.get("/tunnels", response_model=List[TunnelListResponse])
async def list_tunnels(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all managed tunnels"""
    tunnels = db.query(CloudflareTunnel).order_by(CloudflareTunnel.name).all()
    result = []
    for t in tunnels:
        # Update status from live check
        live_status = cloudflare_service.get_service_status(t.name)
        t.status = TunnelStatus(live_status)
        result.append(TunnelListResponse(
            id=t.id,
            tunnel_id=t.tunnel_id,
            name=t.name,
            status=t.status,
            ingress_count=len(t.ingress_rules),
            created_at=t.created_at
        ))
    db.commit()
    return result


@router.post("/tunnels", response_model=TunnelResponse)
async def create_tunnel(
    data: TunnelCreate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Create a new Cloudflare tunnel"""
    # Check if cloudflared is installed
    installed, _ = cloudflare_service.check_cloudflared_installed()
    if not installed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="cloudflared is not installed on this server"
        )

    # Check if name already exists
    existing = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.name == data.name
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tunnel with this name already exists"
        )

    # Create tunnel via CLI
    success, result = cloudflare_service.create_tunnel(data.name)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=result.get('error', 'Failed to create tunnel')
        )

    # Generate config file path
    config_file = cloudflare_service.get_config_path(data.name)

    # Save to database
    tunnel = CloudflareTunnel(
        tunnel_id=result['tunnel_id'],
        name=data.name,
        credentials_file=result['credentials_file'],
        config_file=config_file,
        status=TunnelStatus.STOPPED,
        created_by=current_user.id
    )
    db.add(tunnel)
    db.flush()

    # Add default catch-all rule
    catch_all = IngressRule(
        tunnel_id=tunnel.id,
        priority=999,
        service="http_status:404",
        is_catch_all=True
    )
    db.add(catch_all)
    db.commit()
    db.refresh(tunnel)

    # Generate initial config file
    _regenerate_config(tunnel, db)

    AuditService.log_create(
        db, "cloudflare_tunnel", tunnel.id, tunnel.name,
        current_user.id, request
    )

    return tunnel


@router.get("/tunnels/{tunnel_id}", response_model=TunnelResponse)
async def get_tunnel(
    tunnel_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get tunnel details with ingress rules"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    # Update live status
    live_status = cloudflare_service.get_service_status(tunnel.name)
    tunnel.status = TunnelStatus(live_status)
    db.commit()

    return tunnel


@router.delete("/tunnels/{tunnel_id}")
async def delete_tunnel(
    tunnel_id: int,
    force: bool = False,
    request: Request = None,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Delete a tunnel"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    # Stop tunnel if running
    cloudflare_service.stop_tunnel(tunnel.name)

    # Delete via CLI
    success, message = cloudflare_service.delete_tunnel(tunnel.tunnel_id, force=force)
    if not success and not force:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete tunnel: {message}"
        )

    tunnel_name = tunnel.name
    db.delete(tunnel)
    db.commit()

    AuditService.log_delete(
        db, "cloudflare_tunnel", tunnel_id, tunnel_name,
        current_user.id, request
    )

    return {"message": "Tunnel deleted successfully"}


# ==================== Service Control ====================

@router.post("/tunnels/{tunnel_id}/start", response_model=ServiceActionResponse)
async def start_tunnel(
    tunnel_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Start the tunnel service"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    # Validate config first
    valid, msg = cloudflare_service.validate_config(tunnel.config_file)
    if not valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid configuration: {msg}"
        )

    success, message = cloudflare_service.start_tunnel(tunnel.name, tunnel.config_file)
    new_status = TunnelStatus.RUNNING if success else TunnelStatus.ERROR
    tunnel.status = new_status
    db.commit()

    AuditService.log(
        db=db,
        action="START",
        resource_type="cloudflare_tunnel",
        resource_id=tunnel.id,
        resource_name=tunnel.name,
        user_id=current_user.id,
        details={"success": success, "message": message},
        request=request,
        status="success" if success else "failed"
    )

    return ServiceActionResponse(success=success, message=message, status=new_status)


@router.post("/tunnels/{tunnel_id}/stop", response_model=ServiceActionResponse)
async def stop_tunnel(
    tunnel_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Stop the tunnel service"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    success, message = cloudflare_service.stop_tunnel(tunnel.name)
    tunnel.status = TunnelStatus.STOPPED
    db.commit()

    AuditService.log(
        db=db,
        action="STOP",
        resource_type="cloudflare_tunnel",
        resource_id=tunnel.id,
        resource_name=tunnel.name,
        user_id=current_user.id,
        details={"success": success, "message": message},
        request=request,
        status="success"
    )

    return ServiceActionResponse(
        success=success,
        message=message,
        status=TunnelStatus.STOPPED
    )


@router.post("/tunnels/{tunnel_id}/restart", response_model=ServiceActionResponse)
async def restart_tunnel(
    tunnel_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Restart the tunnel service"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    # Validate config first
    valid, msg = cloudflare_service.validate_config(tunnel.config_file)
    if not valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid configuration: {msg}"
        )

    success, message = cloudflare_service.restart_tunnel(tunnel.name, tunnel.config_file)
    new_status = TunnelStatus.RUNNING if success else TunnelStatus.ERROR
    tunnel.status = new_status
    db.commit()

    AuditService.log(
        db=db,
        action="RESTART",
        resource_type="cloudflare_tunnel",
        resource_id=tunnel.id,
        resource_name=tunnel.name,
        user_id=current_user.id,
        details={"success": success, "message": message},
        request=request,
        status="success" if success else "failed"
    )

    return ServiceActionResponse(success=success, message=message, status=new_status)


# ==================== Ingress Rules ====================

@router.get("/tunnels/{tunnel_id}/ingress", response_model=List[IngressRuleResponse])
async def list_ingress_rules(
    tunnel_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List ingress rules for a tunnel"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    rules = sorted(tunnel.ingress_rules, key=lambda r: (r.is_catch_all, r.priority))
    return [_rule_to_response(r) for r in rules]


@router.post("/tunnels/{tunnel_id}/ingress", response_model=IngressRuleResponse)
async def create_ingress_rule(
    tunnel_id: int,
    data: IngressRuleCreate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Add an ingress rule to a tunnel"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    # Get next priority (before catch-all)
    non_catchall_rules = [r for r in tunnel.ingress_rules if not r.is_catch_all]
    max_priority = max([r.priority for r in non_catchall_rules], default=-1)

    rule = IngressRule(
        tunnel_id=tunnel.id,
        priority=max_priority + 1,
        hostname=data.hostname,
        path=data.path,
        service=data.service,
        origin_request=json.dumps(data.origin_request) if data.origin_request else None,
        is_catch_all=False
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)

    # Regenerate config
    _regenerate_config(tunnel, db)

    AuditService.log_create(
        db, "ingress_rule", rule.id,
        f"{rule.hostname or '*'} -> {rule.service}",
        current_user.id, request
    )

    return _rule_to_response(rule)


@router.put("/tunnels/{tunnel_id}/ingress/{rule_id}", response_model=IngressRuleResponse)
async def update_ingress_rule(
    tunnel_id: int,
    rule_id: int,
    data: IngressRuleUpdate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Update an ingress rule"""
    rule = db.query(IngressRule).filter(
        IngressRule.id == rule_id,
        IngressRule.tunnel_id == tunnel_id
    ).first()
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rule not found"
        )

    if rule.is_catch_all and data.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot set hostname on catch-all rule"
        )

    if data.hostname is not None:
        rule.hostname = data.hostname
    if data.path is not None:
        rule.path = data.path
    if data.service is not None:
        rule.service = data.service
    if data.origin_request is not None:
        rule.origin_request = json.dumps(data.origin_request)
    if data.priority is not None:
        rule.priority = data.priority

    db.commit()
    db.refresh(rule)

    # Regenerate config
    tunnel = rule.tunnel
    _regenerate_config(tunnel, db)

    AuditService.log_update(
        db, "ingress_rule", rule.id,
        f"{rule.hostname or '*'} -> {rule.service}",
        current_user.id, {}, request
    )

    return _rule_to_response(rule)


@router.delete("/tunnels/{tunnel_id}/ingress/{rule_id}")
async def delete_ingress_rule(
    tunnel_id: int,
    rule_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Delete an ingress rule"""
    rule = db.query(IngressRule).filter(
        IngressRule.id == rule_id,
        IngressRule.tunnel_id == tunnel_id
    ).first()
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rule not found"
        )

    if rule.is_catch_all:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete catch-all rule"
        )

    tunnel = rule.tunnel
    rule_name = f"{rule.hostname or '*'} -> {rule.service}"
    db.delete(rule)
    db.commit()

    # Regenerate config
    _regenerate_config(tunnel, db)

    AuditService.log_delete(
        db, "ingress_rule", rule_id, rule_name,
        current_user.id, request
    )

    return {"message": "Rule deleted successfully"}


@router.post("/tunnels/{tunnel_id}/ingress/reorder")
async def reorder_ingress_rules(
    tunnel_id: int,
    rule_ids: List[int],
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Reorder ingress rules"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    for priority, rule_id in enumerate(rule_ids):
        rule = db.query(IngressRule).filter(
            IngressRule.id == rule_id,
            IngressRule.tunnel_id == tunnel_id
        ).first()
        if rule and not rule.is_catch_all:
            rule.priority = priority

    db.commit()
    _regenerate_config(tunnel, db)

    AuditService.log(
        db=db,
        action="REORDER",
        resource_type="ingress_rules",
        resource_id=tunnel.id,
        resource_name=tunnel.name,
        user_id=current_user.id,
        details={"new_order": rule_ids},
        request=request,
        status="success"
    )

    return {"message": "Rules reordered successfully"}


# ==================== Config Management ====================

@router.get("/tunnels/{tunnel_id}/config", response_model=TunnelConfigResponse)
async def get_tunnel_config(
    tunnel_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get the current config file content"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    success, config = cloudflare_service.read_config(tunnel.config_file)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=config.get('error', 'Failed to read config')
        )

    # Read raw YAML
    try:
        with open(tunnel.config_file, 'r') as f:
            raw_yaml = f.read()
    except Exception:
        raw_yaml = ""

    return TunnelConfigResponse(
        tunnel=config.get('tunnel', ''),
        credentials_file=config.get('credentials-file', ''),
        ingress=config.get('ingress', []),
        raw_yaml=raw_yaml
    )


@router.post("/tunnels/{tunnel_id}/config/validate", response_model=ConfigValidationResponse)
async def validate_tunnel_config(
    tunnel_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Validate the tunnel config"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    valid, message = cloudflare_service.validate_config(tunnel.config_file)
    return ConfigValidationResponse(valid=valid, message=message)


@router.post("/tunnels/{tunnel_id}/config/apply")
async def apply_config(
    tunnel_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Apply config changes and restart tunnel"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    # Validate first
    valid, message = cloudflare_service.validate_config(tunnel.config_file)
    if not valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid config: {message}"
        )

    # Restart tunnel to apply changes
    success, msg = cloudflare_service.restart_tunnel(tunnel.name, tunnel.config_file)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=msg
        )

    tunnel.status = TunnelStatus.RUNNING
    db.commit()

    AuditService.log(
        db=db,
        action="APPLY_CONFIG",
        resource_type="cloudflare_tunnel",
        resource_id=tunnel.id,
        resource_name=tunnel.name,
        user_id=current_user.id,
        details={},
        request=request,
        status="success"
    )

    return {"message": "Config applied and tunnel restarted"}


# ==================== Cloudflare API Config ====================

@router.get("/api-config", response_model=Optional[CloudflareAPIConfigResponse])
async def get_api_config(
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Get Cloudflare API configuration"""
    config = db.query(CloudflareAPIConfig).first()
    return config


@router.post("/api-config", response_model=CloudflareAPIConfigResponse)
async def set_api_config(
    data: CloudflareAPIConfigCreate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Configure Cloudflare API credentials"""
    config = db.query(CloudflareAPIConfig).first()

    encrypted_token = encryption_service.encrypt(data.api_token)

    if config:
        config.api_token = encrypted_token
        config.account_id = data.account_id
        config.zone_id = data.zone_id
    else:
        config = CloudflareAPIConfig(
            api_token=encrypted_token,
            account_id=data.account_id,
            zone_id=data.zone_id,
            is_encrypted=True,
            created_by=current_user.id
        )
        db.add(config)

    db.commit()
    db.refresh(config)

    AuditService.log(
        db=db,
        action="UPDATE" if config.id else "CREATE",
        resource_type="cloudflare_api_config",
        resource_id=config.id,
        resource_name="Cloudflare API Config",
        user_id=current_user.id,
        details={"account_id": data.account_id},
        request=request,
        status="success"
    )

    return config


@router.post("/tunnels/{tunnel_id}/sync", response_model=CloudflareSyncResponse)
async def sync_to_cloudflare(
    tunnel_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Sync tunnel configuration to Cloudflare API"""
    tunnel = db.query(CloudflareTunnel).filter(
        CloudflareTunnel.id == tunnel_id
    ).first()
    if not tunnel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tunnel not found"
        )

    api_config = db.query(CloudflareAPIConfig).first()
    if not api_config:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cloudflare API not configured"
        )

    # Decrypt API token
    try:
        api_token = encryption_service.decrypt(api_config.api_token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to decrypt API token"
        )

    # Build config for API
    sorted_rules = sorted(tunnel.ingress_rules, key=lambda x: (x.is_catch_all, x.priority))
    ingress_list = []
    for r in sorted_rules:
        rule_dict = {"service": r.service}
        if r.hostname:
            rule_dict["hostname"] = r.hostname
        if r.path:
            rule_dict["path"] = r.path
        if r.origin_request:
            try:
                rule_dict["originRequest"] = json.loads(r.origin_request)
            except Exception:
                pass
        ingress_list.append(rule_dict)

    ingress_config = {"ingress": ingress_list}

    success, message = await cloudflare_service.api_update_tunnel_config(
        api_token,
        api_config.account_id,
        tunnel.tunnel_id,
        ingress_config
    )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=message
        )

    AuditService.log(
        db=db,
        action="SYNC",
        resource_type="cloudflare_tunnel",
        resource_id=tunnel.id,
        resource_name=tunnel.name,
        user_id=current_user.id,
        details={"synced_rules": len(tunnel.ingress_rules)},
        request=request,
        status="success"
    )

    return CloudflareSyncResponse(
        success=True,
        message=message,
        synced_rules=len(tunnel.ingress_rules)
    )


# ==================== Helper Functions ====================

def _regenerate_config(tunnel: CloudflareTunnel, db: Session):
    """Regenerate config file from database"""
    rules = sorted(tunnel.ingress_rules, key=lambda r: (r.is_catch_all, r.priority))

    ingress_data = []
    for rule in rules:
        rule_dict = {"service": rule.service}
        if rule.hostname:
            rule_dict["hostname"] = rule.hostname
        if rule.path:
            rule_dict["path"] = rule.path
        if rule.origin_request:
            try:
                rule_dict["origin_request"] = json.loads(rule.origin_request)
            except Exception:
                pass
        ingress_data.append(rule_dict)

    config = cloudflare_service.generate_config(
        tunnel.tunnel_id,
        tunnel.credentials_file,
        ingress_data
    )

    cloudflare_service.write_config(tunnel.config_file, config)


def _rule_to_response(rule: IngressRule) -> IngressRuleResponse:
    """Convert IngressRule model to response schema"""
    origin_request = None
    if rule.origin_request:
        try:
            origin_request = json.loads(rule.origin_request)
        except Exception:
            pass

    return IngressRuleResponse(
        id=rule.id,
        tunnel_id=rule.tunnel_id,
        priority=rule.priority,
        hostname=rule.hostname,
        path=rule.path,
        service=rule.service,
        origin_request=origin_request,
        is_catch_all=rule.is_catch_all,
        created_at=rule.created_at,
        updated_at=rule.updated_at
    )
