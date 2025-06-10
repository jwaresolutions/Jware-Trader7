"""
Trade model for tracking individual trades.
"""

from sqlalchemy import Column, String, Numeric, DateTime, Boolean, ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID, ENUM
from sqlalchemy.orm import relationship
from .base import Base, UUIDMixin, TimestampMixin
from .enums import OrderSide


class Trade(Base, UUIDMixin, TimestampMixin):
    """Trade model for tracking individual trades."""
    
    __tablename__ = "trades"
    
    # Strategy and backtest relationships
    strategy_id = Column(UUID(as_uuid=True), ForeignKey("strategies.id", ondelete="CASCADE"), nullable=False)
    backtest_id = Column(UUID(as_uuid=True), ForeignKey("backtest_results.id", ondelete="CASCADE"))
    
    # Trade details
    symbol = Column(String(20), nullable=False)
    side = Column(ENUM(OrderSide), nullable=False)
    quantity = Column(Numeric(12, 4), nullable=False)
    
    # Pricing
    entry_price = Column(Numeric(12, 4), nullable=False)
    exit_price = Column(Numeric(12, 4))
    
    # Timing
    entry_time = Column(DateTime(timezone=True), nullable=False)
    exit_time = Column(DateTime(timezone=True))
    
    # Performance
    pnl = Column(Numeric(12, 4))
    pnl_percent = Column(Numeric(8, 4))
    commission = Column(Numeric(8, 4), default=0)
    
    # Trading flags
    is_paper = Column(Boolean, default=True)
    
    # External reference
    order_id = Column(String(100))  # External broker order ID
    
    # Additional information
    notes = Column(Text)
    
    # Relationships
    strategy = relationship("Strategy", back_populates="trades")
    backtest_result = relationship("BacktestResult", back_populates="trades")
    
    def __repr__(self):
        return f"<Trade({self.symbol}, {self.side.value}, {self.quantity})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'strategy_id': str(self.strategy_id),
            'backtest_id': str(self.backtest_id) if self.backtest_id else None,
            'symbol': self.symbol,
            'side': self.side.value if self.side else None,
            'quantity': float(self.quantity) if self.quantity else None,
            'entry_price': float(self.entry_price) if self.entry_price else None,
            'exit_price': float(self.exit_price) if self.exit_price else None,
            'entry_time': self.entry_time.isoformat() if self.entry_time else None,
            'exit_time': self.exit_time.isoformat() if self.exit_time else None,
            'pnl': float(self.pnl) if self.pnl else None,
            'pnl_percent': float(self.pnl_percent) if self.pnl_percent else None,
            'commission': float(self.commission) if self.commission else None,
            'is_paper': self.is_paper,
            'order_id': self.order_id,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def to_summary(self):
        """Convert model to summary dictionary for listings."""
        return {
            'id': str(self.id),
            'symbol': self.symbol,
            'side': self.side.value if self.side else None,
            'quantity': float(self.quantity) if self.quantity else None,
            'entry_price': float(self.entry_price) if self.entry_price else None,
            'exit_price': float(self.exit_price) if self.exit_price else None,
            'pnl': float(self.pnl) if self.pnl else None,
            'pnl_percent': float(self.pnl_percent) if self.pnl_percent else None,
            'is_paper': self.is_paper,
            'entry_time': self.entry_time.isoformat() if self.entry_time else None,
            'exit_time': self.exit_time.isoformat() if self.exit_time else None
        }
    
    @property
    def is_open(self):
        """Check if trade is still open."""
        return self.exit_time is None
    
    @property
    def duration(self):
        """Calculate trade duration in seconds."""
        if self.exit_time and self.entry_time:
            return (self.exit_time - self.entry_time).total_seconds()
        return None