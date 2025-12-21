from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models.user import User, UserRole
from app.models.playbook import Playbook
from app.schemas.playbook import (
    PlaybookCreate, PlaybookUpdate, PlaybookResponse, PlaybookListResponse
)
from app.utils.auth import get_current_active_user, require_role
from app.utils.file_manager import FileManager
from app.services.ansible_service import AnsibleService
from app.services.playbook_templates import (
    get_all_templates,
    get_template_by_id,
    get_categories,
)
from app.config import settings

router = APIRouter()
ansible_service = AnsibleService()


@router.get("", response_model=List[PlaybookListResponse])
async def list_playbooks(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """List all playbooks"""
    return db.query(Playbook).order_by(Playbook.name).all()


# Template endpoints - must be before /{playbook_id} to avoid route conflicts
@router.get("/templates")
async def list_templates(
    current_user: User = Depends(get_current_active_user),
):
    """List all available playbook templates"""
    templates = get_all_templates()
    return {
        "templates": templates,
        "categories": get_categories(),
    }


@router.get("/templates/{template_id}")
async def get_template(
    template_id: str,
    current_user: User = Depends(get_current_active_user),
):
    """Get a specific template by ID"""
    template = get_template_by_id(template_id)
    if not template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Template not found"
        )
    return template


@router.post("", response_model=PlaybookResponse)
async def create_playbook(
    playbook_data: PlaybookCreate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Create a new playbook"""
    # Generate file path if not provided
    if playbook_data.file_path:
        file_path = playbook_data.file_path
    else:
        file_path = FileManager.sanitize_filename(playbook_data.name) + ".yml"

    # Check if file already exists
    full_path = settings.PLAYBOOKS_DIR / file_path
    if full_path.exists():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Playbook file already exists"
        )

    # Validate YAML
    is_valid, error = FileManager.validate_yaml(playbook_data.content)

    # Write playbook file
    FileManager.write_file_sync(full_path, playbook_data.content)

    # Validate with ansible-playbook if YAML is valid
    validation_error = error
    if is_valid:
        is_valid, validation_error = ansible_service.validate_playbook(str(full_path))

    playbook = Playbook(
        name=playbook_data.name,
        description=playbook_data.description,
        file_path=file_path,
        content=playbook_data.content,
        is_valid=is_valid,
        validation_error=validation_error,
        created_by=current_user.id,
    )
    db.add(playbook)
    db.commit()
    db.refresh(playbook)
    return playbook


@router.get("/{playbook_id}", response_model=PlaybookResponse)
async def get_playbook(
    playbook_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Get playbook by ID"""
    playbook = db.query(Playbook).filter(Playbook.id == playbook_id).first()
    if not playbook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found"
        )

    # Read content from file if not cached
    if not playbook.content:
        full_path = settings.PLAYBOOKS_DIR / playbook.file_path
        if full_path.exists():
            playbook.content = FileManager.read_file_sync(full_path)

    return playbook


@router.put("/{playbook_id}", response_model=PlaybookResponse)
async def update_playbook(
    playbook_id: int,
    playbook_data: PlaybookUpdate,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
    db: Session = Depends(get_db)
):
    """Update a playbook"""
    playbook = db.query(Playbook).filter(Playbook.id == playbook_id).first()
    if not playbook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found"
        )

    if playbook_data.name:
        playbook.name = playbook_data.name
    if playbook_data.description is not None:
        playbook.description = playbook_data.description

    if playbook_data.content:
        # Validate YAML
        is_valid, error = FileManager.validate_yaml(playbook_data.content)

        # Write updated content to file
        full_path = settings.PLAYBOOKS_DIR / playbook.file_path
        FileManager.write_file_sync(full_path, playbook_data.content)

        # Validate with ansible-playbook
        validation_error = error
        if is_valid:
            is_valid, validation_error = ansible_service.validate_playbook(str(full_path))

        playbook.content = playbook_data.content
        playbook.is_valid = is_valid
        playbook.validation_error = validation_error
        playbook.version += 1

    db.commit()
    db.refresh(playbook)
    return playbook


@router.delete("/{playbook_id}")
async def delete_playbook(
    playbook_id: int,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    db: Session = Depends(get_db)
):
    """Delete a playbook"""
    playbook = db.query(Playbook).filter(Playbook.id == playbook_id).first()
    if not playbook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found"
        )

    # Delete file
    full_path = settings.PLAYBOOKS_DIR / playbook.file_path
    FileManager.delete_file(full_path)

    db.delete(playbook)
    db.commit()
    return {"message": "Playbook deleted successfully"}


@router.post("/{playbook_id}/validate")
async def validate_playbook(
    playbook_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    """Validate a playbook syntax"""
    playbook = db.query(Playbook).filter(Playbook.id == playbook_id).first()
    if not playbook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook not found"
        )

    full_path = settings.PLAYBOOKS_DIR / playbook.file_path
    if not full_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Playbook file not found"
        )

    is_valid, error = ansible_service.validate_playbook(str(full_path))

    playbook.is_valid = is_valid
    playbook.validation_error = error
    db.commit()

    return {
        "is_valid": is_valid,
        "error": error,
    }


# File browser endpoints
@router.get("/files/list")
async def list_playbook_files(
    current_user: User = Depends(get_current_active_user),
):
    """List playbook files in the playbooks directory"""
    files = FileManager.list_files(settings.PLAYBOOKS_DIR, "*.yml")
    files.extend(FileManager.list_files(settings.PLAYBOOKS_DIR, "*.yaml"))

    return [
        {
            "name": f.name,
            "path": str(f.relative_to(settings.PLAYBOOKS_DIR)),
            "size": f.stat().st_size,
            "modified": f.stat().st_mtime,
        }
        for f in files
    ]


# Galaxy roles endpoints
@router.get("/roles/list")
async def list_roles(
    current_user: User = Depends(get_current_active_user),
):
    """List installed Ansible roles"""
    return ansible_service.list_galaxy_roles()


@router.post("/roles/install")
async def install_role(
    role_name: str,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.OPERATOR])),
):
    """Install a role from Ansible Galaxy"""
    success, output = ansible_service.install_galaxy_role(role_name)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=output
        )
    return {"message": "Role installed successfully", "output": output}
