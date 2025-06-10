"""
Strategy model for trading strategies.
"""

from sqlalchemy import Column, String, Text, Boolean, DateTime, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from .base import Base, UUIDMixin, TimestampMixin


class Strategy(Base, UUIDMixin, TimestampMixin):
    """Strategy model for trading strategies."""
    
    __tablename__ = "strategies"
    
    # Basic information
    name = Column(String(255), nullable=False)
    description = Column(Text)
    
    # Configuration and script
    config = Column(JSONB, nullable=False)
    script = Column(Text)
    
    # Status flags
    is_active = Column(Boolean, default=False)
    is_paper = Column(Boolean, default=True)
    
    # User association (for future multi-user support)
    user_id = Column(UUID(as_uuid=True))
    
    # Relationships
    backtest_results = relationship("BacktestResult", back_populates="strategy", cascade="all, delete-orphan")
    trades = relationship("Trade", back_populates="strategy", cascade="all, delete-orphan")
    
    # Constraints
    __table_args__ = (
        UniqueConstraint('name', name='strategies_name_unique'),
    )
    
    def __repr__(self):
        return f"<Strategy({self.name}, active={self.is_active})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'name': self.name,
            'description': self.description,
            'config': self.config,
            'script': self.script,
            'is_active': self.is_active,
            'is_paper': self.is_paper,
            'user_id': str(self.user_id) if self.user_id else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
    
    def to_summary(self):
        """Convert model to summary dictionary for listings."""
        return {
            'id': str(self.id),
            'name': self.name,
            'description': self.description,
            'is_active': self.is_active,
            'is_paper': self.is_paper,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }