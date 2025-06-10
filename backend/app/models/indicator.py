"""
Technical indicators model for strategy configuration.
"""

from sqlalchemy import Column, String, Text, Boolean, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from .base import Base, UUIDMixin, TimestampMixin


class Indicator(Base, UUIDMixin, TimestampMixin):
    """Technical indicators model for strategy configuration."""
    
    __tablename__ = "indicators"
    
    # Basic information
    name = Column(String(100), nullable=False)
    display_name = Column(String(100), nullable=False)
    description = Column(Text)
    
    # Configuration
    parameters = Column(JSONB, nullable=False)
    formula = Column(Text)
    category = Column(String(50))
    
    # Status
    is_active = Column(Boolean, default=True)
    
    # Constraints
    __table_args__ = (
        UniqueConstraint('name', name='indicators_name_unique'),
    )
    
    def __repr__(self):
        return f"<Indicator({self.name}, {self.display_name})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'name': self.name,
            'display_name': self.display_name,
            'description': self.description,
            'parameters': self.parameters,
            'formula': self.formula,
            'category': self.category,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def to_summary(self):
        """Convert model to summary dictionary for listings."""
        return {
            'id': str(self.id),
            'name': self.name,
            'display_name': self.display_name,
            'description': self.description,
            'category': self.category,
            'is_active': self.is_active
        }