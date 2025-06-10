"""
Market data model for time-series data storage.
"""

from sqlalchemy import Column, String, Numeric, BigInteger, Integer, DateTime, Index
from sqlalchemy.dialects.postgresql import ENUM
from sqlalchemy.ext.declarative import declarative_base
from .enums import AssetType, Timeframe

Base = declarative_base()


class MarketData(Base):
    """Market data model for OHLCV time-series data."""
    
    __tablename__ = "market_data"
    
    # Primary columns
    timestamp = Column(DateTime(timezone=True), primary_key=True, nullable=False)
    symbol = Column(String(20), primary_key=True, nullable=False)
    
    # OHLCV data
    open = Column(Numeric(12, 4), nullable=False)
    high = Column(Numeric(12, 4), nullable=False)
    low = Column(Numeric(12, 4), nullable=False)
    close = Column(Numeric(12, 4), nullable=False)
    volume = Column(BigInteger, nullable=False, default=0)
    
    # Additional data
    vwap = Column(Numeric(12, 4))
    trade_count = Column(Integer)
    exchange = Column(String(10))
    
    # Classification
    asset_type = Column(ENUM(AssetType), nullable=False, default=AssetType.STOCK)
    timeframe = Column(ENUM(Timeframe), nullable=False, default=Timeframe.ONE_MINUTE)
    
    # Metadata
    created_at = Column(DateTime(timezone=True), server_default="NOW()")
    
    # Indexes for optimal query performance
    __table_args__ = (
        Index('idx_market_data_symbol_time', 'symbol', 'timestamp'),
        Index('idx_market_data_asset_type', 'asset_type', 'timestamp'),
        Index('idx_market_data_timeframe', 'timeframe', 'timestamp'),
        Index('idx_market_data_symbol_timeframe', 'symbol', 'timeframe', 'timestamp'),
    )
    
    def __repr__(self):
        return f"<MarketData({self.symbol}, {self.timestamp}, {self.close})>"
    
    def to_dict(self):
        """Convert model to dictionary."""
        return {
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'symbol': self.symbol,
            'open': float(self.open) if self.open else None,
            'high': float(self.high) if self.high else None,
            'low': float(self.low) if self.low else None,
            'close': float(self.close) if self.close else None,
            'volume': self.volume,
            'vwap': float(self.vwap) if self.vwap else None,
            'trade_count': self.trade_count,
            'exchange': self.exchange,
            'asset_type': self.asset_type.value if self.asset_type else None,
            'timeframe': self.timeframe.value if self.timeframe else None,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


# Extended Pydantic models for data validation and API serialization

from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from decimal import Decimal
from datetime import datetime
from .enums import AssetType, OrderSide, OrderType, OrderStatus, Timeframe


class QuoteModel(BaseModel):
   """Pydantic model for quote data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={
           Decimal: lambda v: float(v),
           datetime: lambda v: v.isoformat()
       }
   )
   
   symbol: str = Field(..., description="Symbol identifier")
   timestamp: datetime = Field(..., description="Quote timestamp")
   bid: Decimal = Field(..., description="Bid price")
   ask: Decimal = Field(..., description="Ask price")
   bid_size: Optional[int] = Field(None, description="Bid size")
   ask_size: Optional[int] = Field(None, description="Ask size")
   exchange: Optional[str] = Field(None, description="Exchange identifier")
   asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")


class BarModel(BaseModel):
   """Pydantic model for OHLCV bar data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={
           Decimal: lambda v: float(v),
           datetime: lambda v: v.isoformat()
       }
   )
   
   symbol: str = Field(..., description="Symbol identifier")
   timestamp: datetime = Field(..., description="Bar timestamp")
   open: Decimal = Field(..., description="Open price")
   high: Decimal = Field(..., description="High price")
   low: Decimal = Field(..., description="Low price")
   close: Decimal = Field(..., description="Close price")
   volume: int = Field(..., description="Volume")
   vwap: Optional[Decimal] = Field(None, description="Volume weighted average price")
   trade_count: Optional[int] = Field(None, description="Number of trades")
   exchange: Optional[str] = Field(None, description="Exchange identifier")
   asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")
   timeframe: Timeframe = Field(Timeframe.ONE_MINUTE, description="Bar timeframe")


class TradeModel(BaseModel):
   """Pydantic model for trade data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={
           Decimal: lambda v: float(v),
           datetime: lambda v: v.isoformat()
       }
   )
   
   symbol: str = Field(..., description="Symbol identifier")
   timestamp: datetime = Field(..., description="Trade timestamp")
   price: Decimal = Field(..., description="Trade price")
   size: int = Field(..., description="Trade size")
   exchange: Optional[str] = Field(None, description="Exchange identifier")
   conditions: Optional[List[str]] = Field(None, description="Trade conditions")
   asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")


class PositionModel(BaseModel):
   """Pydantic model for position data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={
           Decimal: lambda v: float(v),
           datetime: lambda v: v.isoformat()
       }
   )
   
   symbol: str = Field(..., description="Symbol identifier")
   qty: Decimal = Field(..., description="Position quantity")
   market_value: Decimal = Field(..., description="Current market value")
   cost_basis: Decimal = Field(..., description="Cost basis")
   unrealized_pl: Decimal = Field(..., description="Unrealized P&L")
   unrealized_plpc: Decimal = Field(..., description="Unrealized P&L percentage")
   current_price: Decimal = Field(..., description="Current price")
   lastday_price: Decimal = Field(..., description="Previous day price")
   change_today: Decimal = Field(..., description="Change today")
   asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")
   side: OrderSide = Field(..., description="Position side (long/short)")


class OrderModel(BaseModel):
   """Pydantic model for order data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={
           Decimal: lambda v: float(v),
           datetime: lambda v: v.isoformat()
       }
   )
   
   id: str = Field(..., description="Order identifier")
   symbol: str = Field(..., description="Symbol identifier")
   qty: Decimal = Field(..., description="Order quantity")
   filled_qty: Decimal = Field(..., description="Filled quantity")
   order_type: OrderType = Field(..., description="Order type")
   side: OrderSide = Field(..., description="Order side")
   status: OrderStatus = Field(..., description="Order status")
   submitted_at: datetime = Field(..., description="Submission timestamp")
   filled_at: Optional[datetime] = Field(None, description="Fill timestamp")
   limit_price: Optional[Decimal] = Field(None, description="Limit price")
   stop_price: Optional[Decimal] = Field(None, description="Stop price")
   avg_fill_price: Optional[Decimal] = Field(None, description="Average fill price")
   asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")


class AccountModel(BaseModel):
   """Pydantic model for account data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={
           Decimal: lambda v: float(v),
           datetime: lambda v: v.isoformat()
       }
   )
   
   id: str = Field(..., description="Account identifier")
   equity: Decimal = Field(..., description="Total equity")
   cash: Decimal = Field(..., description="Cash balance")
   buying_power: Decimal = Field(..., description="Buying power")
   day_trade_buying_power: Decimal = Field(..., description="Day trade buying power")
   portfolio_value: Decimal = Field(..., description="Portfolio value")
   last_equity: Decimal = Field(..., description="Previous day equity")
   currency: str = Field("USD", description="Account currency")


class MarketStatusModel(BaseModel):
   """Pydantic model for market status data validation."""
   model_config = ConfigDict(
       arbitrary_types_allowed=True,
       json_encoders={datetime: lambda v: v.isoformat()}
   )
   
   is_open: bool = Field(..., description="Whether market is open")
   next_open: Optional[datetime] = Field(None, description="Next market open time")
   next_close: Optional[datetime] = Field(None, description="Next market close time")
   timestamp: Optional[datetime] = Field(None, description="Status timestamp")


class SymbolSearchResult(BaseModel):
   """Pydantic model for symbol search results."""
   model_config = ConfigDict(arbitrary_types_allowed=True)
   
   symbol: str = Field(..., description="Symbol identifier")
   name: str = Field(..., description="Company/asset name")
   exchange: Optional[str] = Field(None, description="Exchange")
   asset_class: Optional[str] = Field(None, description="Asset class")
   status: Optional[str] = Field(None, description="Trading status")
   tradable: Optional[bool] = Field(None, description="Whether tradable")
   market: Optional[str] = Field(None, description="Market")
   locale: Optional[str] = Field(None, description="Locale")
   type: Optional[str] = Field(None, description="Asset type")
   active: Optional[bool] = Field(None, description="Whether active")
   currency_symbol: Optional[str] = Field(None, description="Currency")