from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class TunnelStatus(str, enum.Enum):
    UNKNOWN = "unknown"
    RUNNING = "running"
    STOPPED = "stopped"
    ERROR = "error"


class CloudflareTunnel(Base):
    __tablename__ = "cloudflare_tunnels"

    id = Column(Integer, primary_key=True, index=True)
    tunnel_id = Column(String(36), unique=True, nullable=False, index=True)  # UUID from cloudflared
    name = Column(String(100), nullable=False, unique=True)
    credentials_file = Column(String(500))
    config_file = Column(String(500))
    status = Column(Enum(TunnelStatus), default=TunnelStatus.UNKNOWN)
    account_id = Column(String(100))

    # Audit fields
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))

    # Relationships
    ingress_rules = relationship("IngressRule", back_populates="tunnel", cascade="all, delete-orphan")
    creator = relationship("User", backref="cloudflare_tunnels")


class IngressRule(Base):
    __tablename__ = "ingress_rules"

    id = Column(Integer, primary_key=True, index=True)
    tunnel_id = Column(Integer, ForeignKey("cloudflare_tunnels.id", ondelete="CASCADE"), nullable=False)
    priority = Column(Integer, default=0)
    hostname = Column(String(255))  # e.g., "app.example.com" (null for catch-all)
    path = Column(String(255))  # Optional path matching
    service = Column(String(500), nullable=False)  # e.g., "http://localhost:8080"
    origin_request = Column(Text)  # JSON for originRequest options
    is_catch_all = Column(Boolean, default=False)

    # Audit fields
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    tunnel = relationship("CloudflareTunnel", back_populates="ingress_rules")


class CloudflareAPIConfig(Base):
    __tablename__ = "cloudflare_api_config"

    id = Column(Integer, primary_key=True, index=True)
    api_token = Column(Text, nullable=False)  # Encrypted
    account_id = Column(String(100), nullable=False)
    zone_id = Column(String(100))
    is_encrypted = Column(Boolean, default=True)

    # Audit fields
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    created_by = Column(Integer, ForeignKey("users.id"))

    # Relationships
    creator = relationship("User", backref="cloudflare_api_configs")
