"""
Backtest results model for strategy backtesting.
"""

from sqlalchemy import Column, String, Date, Numeric, Integer, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from .base import Base, UUIDMixin, TimestampMixin


class BacktestResult(Base, UUIDMixin, TimestampMixin):
    """Backtest results model for strategy performance tracking."""
    
    __tablename__ = "backtest_results"
    
    # Strategy relationship
    strategy_id = Column(UUID(as_uuid=True), ForeignKey("strategies.id", ondelete="CASCADE"), nullable=False)
    
    # Basic information
    name = Column(String(255))
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    
    # Capital and returns
    initial_capital = Column(Numeric(15, 2), nullable=False)
    final_capital = Column(Numeric(15, 2), nullable=False)
    total_return = Column(Numeric(8, 4), nullable=False)
    annual_return = Column(Numeric(8, 4))
    
    # Risk metrics
    sharpe_ratio = Column(Numeric(8, 4))
    sortino_ratio = Column(Numeric(8, 4))
    max_drawdown = Column(Numeric(8, 4))
    max_drawdown_duration = Column(Integer)
    volatility = Column(Numeric(8, 4))
    
    # Trade statistics
    total_trades = Column(Integer, default=0)
    winning_trades = Column(Integer, default=0)
    losing_trades = Column(Integer, default=0)
    win_rate = Column(Numeric(5, 4))
    avg_win = Column(Numeric(12, 4))
    avg_loss = Column(Numeric(12, 4))
    profit_factor = Column(Numeric(8, 4))
    
    # Relationships
    strategy = relationship("Strategy", back_populates="backtest_results")
    trades = relationship("Trade", back_populates="backtest_result", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<BacktestResult({self.name}, {self.total_return:.2%})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'id': str(self.id),
            'strategy_id': str(self.strategy_id),
            'name': self.name,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'initial_capital': float(self.initial_capital) if self.initial_capital else None,
            'final_capital': float(self.final_capital) if self.final_capital else None,
            'total_return': float(self.total_return) if self.total_return else None,
            'annual_return': float(self.annual_return) if self.annual_return else None,
            'sharpe_ratio': float(self.sharpe_ratio) if self.sharpe_ratio else None,
            'sortino_ratio': float(self.sortino_ratio) if self.sortino_ratio else None,
            'max_drawdown': float(self.max_drawdown) if self.max_drawdown else None,
            'max_drawdown_duration': self.max_drawdown_duration,
            'volatility': float(self.volatility) if self.volatility else None,
            'total_trades': self.total_trades,
            'winning_trades': self.winning_trades,
            'losing_trades': self.losing_trades,
            'win_rate': float(self.win_rate) if self.win_rate else None,
            'avg_win': float(self.avg_win) if self.avg_win else None,
            'avg_loss': float(self.avg_loss) if self.avg_loss else None,
            'profit_factor': float(self.profit_factor) if self.profit_factor else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
    
    def to_summary(self):
        """Convert model to summary dictionary for listings."""
        return {
            'id': str(self.id),
            'name': self.name,
            'start_date': self.start_date.isoformat() if self.start_date else None,
            'end_date': self.end_date.isoformat() if self.end_date else None,
            'total_return': float(self.total_return) if self.total_return else None,
            'sharpe_ratio': float(self.sharpe_ratio) if self.sharpe_ratio else None,
            'total_trades': self.total_trades,
            'win_rate': float(self.win_rate) if self.win_rate else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }