"""
Sentiment data model for tracking market sentiment.
"""

from sqlalchemy import Column, String, Numeric, DateTime, Text, Index
from .base import Base, UUIDMixin, TimestampMixin


class SentimentData(Base, UUIDMixin, TimestampMixin):
    """Sentiment data model for tracking market sentiment from various sources."""
    
    __tablename__ = "sentiment_data"
    
    # Security information
    symbol = Column(String(20), nullable=False)
    
    # Source information
    source = Column(String(50), nullable=False)  # twitter, reddit, news, etc.
    
    # Sentiment metrics
    sentiment_score = Column(Numeric(5, 4), nullable=False)  # -1 to 1 scale
    confidence = Column(Numeric(5, 4))  # 0 to 1 scale
    
    # Content information
    text_snippet = Column(Text)
    url = Column(Text)
    author = Column(String(100))
    
    # Timing
    timestamp = Column(DateTime(timezone=True), server_default="NOW()")
    
    # Indexes for performance
    __table_args__ = (
        Index('idx_sentiment_symbol_time', 'symbol', 'timestamp'),
    )
    
    def __repr__(self):
        return f"<SentimentData({self.symbol}, {self.source}, {self.sentiment_score})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'symbol': self.symbol,
            'source': self.source,
            'sentiment_score': float(self.sentiment_score) if self.sentiment_score else None,
            'confidence': float(self.confidence) if self.confidence else None,
            'text_snippet': self.text_snippet,
            'url': self.url,
            'author': self.author,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def to_summary(self):
        """Convert model to summary dictionary for listings."""
        return {
            'id': str(self.id),
            'symbol': self.symbol,
            'source': self.source,
            'sentiment_score': float(self.sentiment_score) if self.sentiment_score else None,
            'confidence': float(self.confidence) if self.confidence else None,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }
    
    @property
    def sentiment_label(self):
        """Get sentiment label based on score."""
        if self.sentiment_score is None:
            return "neutral"
        
        score = float(self.sentiment_score)
        if score > 0.3:
            return "positive"
        elif score < -0.3:
            return "negative"
        else:
            return "neutral"
    
    @property
    def is_reliable(self):
        """Check if sentiment data is reliable based on confidence."""
        return self.confidence and float(self.confidence) > 0.7