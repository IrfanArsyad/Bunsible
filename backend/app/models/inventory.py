from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Table
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

# Many-to-many relationship table for hosts and groups
host_group_association = Table(
    "host_group_association",
    Base.metadata,
    Column("host_id", Integer, ForeignKey("hosts.id"), primary_key=True),
    Column("group_id", Integer, ForeignKey("host_groups.id"), primary_key=True),
)


class Inventory(Base):
    __tablename__ = "inventories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, index=True, nullable=False)
    description = Column(Text)
    file_path = Column(String(500))  # Path to inventory file if file-based
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))

    # Relationships
    hosts = relationship("Host", back_populates="inventory", cascade="all, delete-orphan")
    groups = relationship("HostGroup", back_populates="inventory", cascade="all, delete-orphan")


class Host(Base):
    __tablename__ = "hosts"

    id = Column(Integer, primary_key=True, index=True)
    hostname = Column(String(255), nullable=False)
    ip_address = Column(String(45))  # IPv6 compatible
    port = Column(Integer, default=22)
    ansible_user = Column(String(100))
    ansible_ssh_private_key = Column(Text)
    variables = Column(Text)  # JSON string of host variables
    description = Column(Text)
    inventory_id = Column(Integer, ForeignKey("inventories.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    inventory = relationship("Inventory", back_populates="hosts")
    groups = relationship(
        "HostGroup",
        secondary=host_group_association,
        back_populates="hosts"
    )


class HostGroup(Base):
    __tablename__ = "host_groups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    variables = Column(Text)  # JSON string of group variables
    inventory_id = Column(Integer, ForeignKey("inventories.id"), nullable=False)
    parent_id = Column(Integer, ForeignKey("host_groups.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    inventory = relationship("Inventory", back_populates="groups")
    hosts = relationship(
        "Host",
        secondary=host_group_association,
        back_populates="groups"
    )
    parent = relationship("HostGroup", remote_side=[id], backref="children")


class HostFacts(Base):
    """Cached Ansible facts for a host"""
    __tablename__ = "host_facts"

    id = Column(Integer, primary_key=True, index=True)
    host_id = Column(Integer, ForeignKey("hosts.id", ondelete="CASCADE"), nullable=False, unique=True)
    facts_data = Column(Text)  # JSON string of Ansible facts
    gathered_at = Column(DateTime(timezone=True))
    gather_status = Column(String(50), default="never_gathered")  # never_gathered, gathering, success, failed
    error_message = Column(Text)

    # Relationship
    host = relationship("Host", backref="facts_record")
