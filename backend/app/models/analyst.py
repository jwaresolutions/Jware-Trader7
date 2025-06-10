"""
Analyst data model for analyst ratings and recommendations.
"""

from sqlalchemy import Column, String, Integer, Numeric, Date, DateTime, Index
from .base import Base, UUIDMixin, TimestampMixin


class AnalystData(Base, UUIDMixin, TimestampMixin):
    """Analyst data model for analyst ratings and recommendations."""
    
    __tablename__ = "analyst_data"
    
    # Security information
    symbol = Column(String(20), nullable=False)
    
    # Analyst information
    analyst_firm = Column(String(100))
    analyst_name = Column(String(100))
    
    # Rating information
    rating = Column(String(20))  # Strong Buy, Buy, Hold, Sell, Strong Sell
    rating_score = Column(Integer)  # 1-5 scale
    
    # Price targets
    target_price = Column(Numeric(12, 4))
    current_price = Column(Numeric(12, 4))
    
    # Timing
    published_date = Column(Date)
    timestamp = Column(DateTime(timezone=True), server_default="NOW()")
    
    # Source
    source = Column(String(50))
    
    # Indexes for performance
    __table_args__ = (
        Index('idx_analyst_symbol_time', 'symbol', 'timestamp'),
    )
    
    def __repr__(self):
        return f"<AnalystData({self.symbol}, {self.rating}, {self.analyst_firm})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'symbol': self.symbol,
            'analyst_firm': self.analyst_firm,
            'analyst_name': self.analyst_name,
            'rating': self.rating,
            'rating_score': self.rating_score,
            'target_price': float(self.target_price) if self.target_price else None,
            'current_price': float(self.current_price) if self.current_price else None,
            'published_date': self.published_date.isoformat() if self.published_date else None,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'source': self.source,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def to_summary(self):
        """Convert model to summary dictionary for listings."""
        return {
            'id': str(self.id),
            'symbol': self.symbol,
            'rating': self.rating,
            'rating_score': self.rating_score,
            'target_price': float(self.target_price) if self.target_price else None,
            'analyst_firm': self.analyst_firm,
            'published_date': self.published_date.isoformat() if self.published_date else None
        }
    
    @property
    def upside_potential(self):
        """Calculate upside potential as percentage."""
        if self.target_price and self.current_price and self.current_price > 0:
            return ((self.target_price - self.current_price) / self.current_price) * 100
        return None