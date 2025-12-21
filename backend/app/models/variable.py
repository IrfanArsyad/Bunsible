from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class VariableScope(str, enum.Enum):
    GLOBAL = "global"
    INVENTORY = "inventory"
    PLAYBOOK = "playbook"


class VariableType(str, enum.Enum):
    PLAIN = "plain"
    SECRET = "secret"
    SSH_KEY = "ssh_key"


class Variable(Base):
    __tablename__ = "variables"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, index=True)
    value = Column(Text, nullable=False)
    description = Column(Text)
    variable_type = Column(Enum(VariableType), default=VariableType.PLAIN, nullable=False)
    is_encrypted = Column(Boolean, default=False)

    # Scope configuration
    scope = Column(Enum(VariableScope), default=VariableScope.GLOBAL, nullable=False)
    inventory_id = Column(Integer, ForeignKey("inventories.id", ondelete="CASCADE"), nullable=True)
    playbook_id = Column(Integer, ForeignKey("playbooks.id", ondelete="CASCADE"), nullable=True)

    # Audit fields
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))

    # Relationships
    inventory = relationship("Inventory", backref="variables")
    playbook = relationship("Playbook", backref="variables")
    creator = relationship("User", backref="created_variables")
