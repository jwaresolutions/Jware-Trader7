"""
Database models for the trading system.
"""

# Import base classes
from .base import Base, UUIDMixin, TimestampMixin

# Import enums
from .enums import AssetType, OrderSide, OrderType, OrderStatus, Timeframe

# Import all models
from .market_data import MarketData
from .strategy import Strategy
from .backtest import BacktestResult
from .trade import Trade
from .indicator import Indicator
from .analyst import AnalystData
from .sentiment import SentimentData
from .user import UserSession

# Export all models for easy import
__all__ = [
    # Base classes
    "Base",
    "UUIDMixin", 
    "TimestampMixin",
    
    # Enums
    "AssetType",
    "OrderSide", 
    "OrderType",
    "OrderStatus",
    "Timeframe",
    
    # Models
    "MarketData",
    "Strategy",
    "BacktestResult", 
    "Trade",
    "Indicator",
    "AnalystData",
    "SentimentData",
    "UserSession"
]

# Legacy aliases for backwards compatibility with existing code
market_data = MarketData
strategies = Strategy
backtest_results = BacktestResult
trades = Trade
indicators = Indicator
analyst_data = AnalystData
sentiment_data = SentimentData
user_sessions = UserSession