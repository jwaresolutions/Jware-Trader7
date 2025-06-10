"""
User session model for authentication.
"""

from sqlalchemy import Column, String, DateTime, Index
from sqlalchemy.dialects.postgresql import UUID
from .base import Base, UUIDMixin, TimestampMixin


class UserSession(Base, UUIDMixin, TimestampMixin):
    """User session model for authentication tracking."""
    
    __tablename__ = "user_sessions"
    
    # Session information
    session_token = Column(String(255), nullable=False)
    user_id = Column(UUID(as_uuid=True))
    
    # Session timing
    expires_at = Column(DateTime(timezone=True), nullable=False)
    last_accessed = Column(DateTime(timezone=True), server_default="NOW()")
    
    # Indexes for performance
    __table_args__ = (
        Index('idx_user_sessions_token', 'session_token'),
    )
    
    def __repr__(self):
        return f"<UserSession({self.user_id}, {self.expires_at})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'session_token': self.session_token,
            'user_id': str(self.user_id) if self.user_id else None,
            'expires_at': self.expires_at.isoformat() if self.expires_at else None,
            'last_accessed': self.last_accessed.isoformat() if self.last_accessed else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    @property
    def is_expired(self):
        """Check if session is expired."""
        from datetime import datetime, timezone
        return self.expires_at < datetime.now(timezone.utc)
    
    @property
    def is_valid(self):
        """Check if session is valid (not expired)."""
        return not self.is_expired