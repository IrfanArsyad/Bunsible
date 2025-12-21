from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models.user import User, UserRole
from app.models.variable import Variable, VariableScope, VariableType
from app.schemas.variable import (
    VariableCreate, VariableUpdate, VariableResponse,
    VariableListResponse, VariableDecryptedResponse
)
from app.utils.auth import get_current_active_user, require_role
from app.services.encryption_service import encryption_service
from app.services.audit_service import AuditService

router = APIRouter()


@router.get("", response_model=List[VariableListResponse])
async def list_variables(
    scope: Optional[str] = None,
    inventory_id: Optional[int] = None,
    playbook_id: Optional[int] = None,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all variables with optional filters"""
    query = db.query(Variable)

    if scope:
        query = query.filter(Variable.scope == scope)
    if inventory_id:
        query = query.filter(Variable.inventory_id == inventory_id)
    if playbook_id:
        query = query.filter(Variable.playbook_id == playbook_id)

    return query.order_by(Variable.scope, Variable.name).all()


@router.post("", response_model=VariableResponse)
async def create_variable(
    var_data: VariableCreate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Create a new variable"""
    # Validate scope constraints
    if var_data.scope == "inventory" and not var_data.inventory_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="inventory_id required for inventory scope"
        )
    if var_data.scope == "playbook" and not var_data.playbook_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="playbook_id required for playbook scope"
        )

    # Check for duplicate name in same scope
    existing = db.query(Variable).filter(
        Variable.name == var_data.name,
        Variable.scope == var_data.scope,
        Variable.inventory_id == var_data.inventory_id,
        Variable.playbook_id == var_data.playbook_id
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Variable with this name already exists in this scope"
        )

    # Encrypt if secret type
    value = var_data.value
    original_value = value
    is_encrypted = var_data.variable_type in [VariableType.SECRET, VariableType.SSH_KEY, "secret", "ssh_key"]
    if is_encrypted:
        value = encryption_service.encrypt(value)

    variable = Variable(
        name=var_data.name,
        value=value,
        description=var_data.description,
        variable_type=var_data.variable_type,
        is_encrypted=is_encrypted,
        scope=var_data.scope,
        inventory_id=var_data.inventory_id,
        playbook_id=var_data.playbook_id,
        created_by=current_user.id,
    )
    db.add(variable)
    db.commit()
    db.refresh(variable)

    AuditService.log_create(
        db, "variable", variable.id, variable.name,
        current_user.id, request
    )

    # Return with masked value for encrypted
    response_value = encryption_service.mask_value(original_value) if is_encrypted else value
    return VariableResponse(
        id=variable.id,
        name=variable.name,
        value=response_value,
        description=variable.description,
        variable_type=variable.variable_type,
        is_encrypted=variable.is_encrypted,
        scope=variable.scope,
        inventory_id=variable.inventory_id,
        playbook_id=variable.playbook_id,
        created_at=variable.created_at,
        updated_at=variable.updated_at,
        created_by=variable.created_by
    )


@router.get("/{variable_id}", response_model=VariableResponse)
async def get_variable(
    variable_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get variable by ID (value masked for secrets)"""
    variable = db.query(Variable).filter(Variable.id == variable_id).first()
    if not variable:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Variable not found"
        )

    # Mask encrypted values
    value = variable.value
    if variable.is_encrypted:
        try:
            decrypted = encryption_service.decrypt(variable.value)
            value = encryption_service.mask_value(decrypted)
        except Exception:
            value = "****"

    return VariableResponse(
        id=variable.id,
        name=variable.name,
        value=value,
        description=variable.description,
        variable_type=variable.variable_type,
        is_encrypted=variable.is_encrypted,
        scope=variable.scope,
        inventory_id=variable.inventory_id,
        playbook_id=variable.playbook_id,
        created_at=variable.created_at,
        updated_at=variable.updated_at,
        created_by=variable.created_by
    )


@router.get("/{variable_id}/decrypt", response_model=VariableDecryptedResponse)
async def get_decrypted_variable(
    variable_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Get decrypted variable value (Admin only)"""
    variable = db.query(Variable).filter(Variable.id == variable_id).first()
    if not variable:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Variable not found"
        )

    value = variable.value
    if variable.is_encrypted:
        try:
            value = encryption_service.decrypt(variable.value)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to decrypt variable"
            )

    # Log the access
    AuditService.log(
        db=db,
        action="VIEW",
        resource_type="variable",
        resource_id=variable.id,
        resource_name=variable.name,
        user_id=current_user.id,
        details={"action": "decrypt_secret"},
        request=request,
        status="success"
    )

    return VariableDecryptedResponse(id=variable.id, name=variable.name, value=value)


@router.put("/{variable_id}", response_model=VariableResponse)
async def update_variable(
    variable_id: int,
    var_data: VariableUpdate,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Update a variable"""
    variable = db.query(Variable).filter(Variable.id == variable_id).first()
    if not variable:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Variable not found"
        )

    if var_data.name:
        variable.name = var_data.name
    if var_data.description is not None:
        variable.description = var_data.description
    if var_data.value:
        if variable.is_encrypted:
            variable.value = encryption_service.encrypt(var_data.value)
        else:
            variable.value = var_data.value

    db.commit()
    db.refresh(variable)

    AuditService.log_update(
        db, "variable", variable.id, variable.name,
        current_user.id, {}, request
    )

    # Mask value for response
    value = variable.value
    if variable.is_encrypted:
        try:
            decrypted = encryption_service.decrypt(variable.value)
            value = encryption_service.mask_value(decrypted)
        except Exception:
            value = "****"

    return VariableResponse(
        id=variable.id,
        name=variable.name,
        value=value,
        description=variable.description,
        variable_type=variable.variable_type,
        is_encrypted=variable.is_encrypted,
        scope=variable.scope,
        inventory_id=variable.inventory_id,
        playbook_id=variable.playbook_id,
        created_at=variable.created_at,
        updated_at=variable.updated_at,
        created_by=variable.created_by
    )


@router.delete("/{variable_id}")
async def delete_variable(
    variable_id: int,
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Delete a variable (Admin only)"""
    variable = db.query(Variable).filter(Variable.id == variable_id).first()
    if not variable:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Variable not found"
        )

    var_name = variable.name
    db.delete(variable)
    db.commit()

    AuditService.log_delete(
        db, "variable", variable_id, var_name,
        current_user.id, request
    )

    return {"message": "Variable deleted successfully"}
