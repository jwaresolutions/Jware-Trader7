"""
Asset type models and enums for multi-asset trading support.
Supports stocks, options, and cryptocurrency trading.
"""

from datetime import datetime, date
from decimal import Decimal
from enum import Enum
from typing import Optional, Dict, Any
from uuid import UUID

from sqlalchemy import Column, String, DateTime, Boolean, Text, DECIMAL, Date
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM
from sqlalchemy.sql import func
from pydantic import BaseModel, Field, validator

from .base import Base


# Asset type enums
class AssetType(str, Enum):
    STOCK = "stock"
    OPTION = "option"
    CRYPTO = "crypto"
    FOREX = "forex"


class OptionType(str, Enum):
    CALL = "call"
    PUT = "put"


class OptionStyle(str, Enum):
    AMERICAN = "american"
    EUROPEAN = "european"


class CryptoType(str, Enum):
    SPOT = "spot"
    FUTURES = "futures"
    PERPETUAL = "perpetual"


class TradingSession(str, Enum):
    REGULAR = "regular"
    PRE_MARKET = "pre_market" 
    AFTER_HOURS = "after_hours"
    EXTENDED = "extended"


class AssetInfo(Base):
    """Enhanced asset information table supporting multiple asset types."""
    
    __tablename__ = "asset_info"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    symbol = Column(String(50), unique=True, nullable=False, index=True)
    asset_type = Column(ENUM(AssetType), nullable=False, index=True)
    
    # Basic asset information
    name = Column(String(255))
    exchange = Column(String(50))
    currency = Column(String(10), default="USD")
    
    # Trading information
    tradable = Column(Boolean, default=True)
    marginable = Column(Boolean, default=False)
    shortable = Column(Boolean, default=False)
    
    # Market data
    tick_size = Column(DECIMAL(10, 8), default=Decimal("0.01"))
    lot_size = Column(DECIMAL(12, 4), default=Decimal("1"))
    min_order_size = Column(DECIMAL(12, 4), default=Decimal("1"))
    max_order_size = Column(DECIMAL(12, 4))
    
    # Stock-specific fields
    sector = Column(String(100))
    industry = Column(String(100))
    market_cap = Column(DECIMAL(20, 2))
    shares_outstanding = Column(DECIMAL(20, 2))
    
    # Options-specific fields
    underlying_symbol = Column(String(50))
    option_type = Column(ENUM(OptionType))
    strike_price = Column(DECIMAL(12, 4))
    expiration_date = Column(Date)
    option_style = Column(ENUM(OptionStyle))
    multiplier = Column(DECIMAL(10, 2), default=Decimal("100"))
    
    # Crypto-specific fields
    crypto_type = Column(ENUM(CryptoType))
    base_asset = Column(String(20))
    quote_asset = Column(String(20))
    
    # Trading sessions
    trading_sessions = Column(String(200))  # JSON array of supported sessions
    
    # Metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    last_price_update = Column(DateTime(timezone=True))
    
    # Market data fields
    last_price = Column(DECIMAL(12, 4))
    bid_price = Column(DECIMAL(12, 4))
    ask_price = Column(DECIMAL(12, 4))
    volume = Column(DECIMAL(20, 2))
    open_price = Column(DECIMAL(12, 4))
    high_price = Column(DECIMAL(12, 4))
    low_price = Column(DECIMAL(12, 4))
    prev_close = Column(DECIMAL(12, 4))
    
    # Derived fields
    change = Column(DECIMAL(12, 4))
    change_percent = Column(DECIMAL(8, 4))
    
    def __repr__(self):
        return f"<AssetInfo(symbol='{self.symbol}', type='{self.asset_type}')>"


# Pydantic models for API requests/responses
class AssetInfoResponse(BaseModel):
    """Response model for asset information."""
    id: UUID
    symbol: str
    asset_type: AssetType
    name: Optional[str]
    exchange: Optional[str]
    currency: str
    tradable: bool
    marginable: bool
    shortable: bool
    tick_size: Decimal
    lot_size: Decimal
    min_order_size: Decimal
    max_order_size: Optional[Decimal]
    
    # Market data
    last_price: Optional[Decimal]
    bid_price: Optional[Decimal]
    ask_price: Optional[Decimal]
    volume: Optional[Decimal]
    change: Optional[Decimal]
    change_percent: Optional[Decimal]
    
    # Asset-specific fields (optional)
    sector: Optional[str] = None
    industry: Optional[str] = None
    underlying_symbol: Optional[str] = None
    option_type: Optional[OptionType] = None
    strike_price: Optional[Decimal] = None
    expiration_date: Optional[date] = None
    crypto_type: Optional[CryptoType] = None
    base_asset: Optional[str] = None
    quote_asset: Optional[str] = None
    
    class Config:
        orm_mode = True


class StockSearchRequest(BaseModel):
    """Request model for stock search."""
    query: str = Field(..., min_length=1, max_length=50)
    limit: int = Field(default=20, ge=1, le=100)
    exchanges: Optional[list[str]] = None
    sectors: Optional[list[str]] = None
    market_cap_min: Optional[Decimal] = None
    market_cap_max: Optional[Decimal] = None


class OptionChainRequest(BaseModel):
    """Request model for option chain data."""
    underlying_symbol: str = Field(..., min_length=1, max_length=20)
    expiration_date: Optional[date] = None
    option_type: Optional[OptionType] = None
    strike_min: Optional[Decimal] = None
    strike_max: Optional[Decimal] = None
    
    @validator('underlying_symbol')
    def symbol_uppercase(cls, v):
        return v.upper()


class CryptoPairRequest(BaseModel):
    """Request model for cryptocurrency pair search."""
    base_asset: Optional[str] = None
    quote_asset: Optional[str] = "USD"
    crypto_type: CryptoType = CryptoType.SPOT
    limit: int = Field(default=50, ge=1, le=200)


class AssetValidationRequest(BaseModel):
    """Request model for asset validation before trading."""
    symbol: str = Field(..., min_length=1, max_length=50)
    asset_type: AssetType
    quantity: Decimal = Field(..., gt=0)
    order_type: str
    side: str
    session: TradingSession = TradingSession.REGULAR
    
    @validator('symbol')
    def symbol_uppercase(cls, v):
        return v.upper()


class AssetValidationResponse(BaseModel):
    """Response model for asset validation."""
    valid: bool
    symbol: str
    asset_type: AssetType
    tradable: bool
    reasons: list[str] = []
    
    # Trading constraints
    min_quantity: Optional[Decimal] = None
    max_quantity: Optional[Decimal] = None
    tick_size: Optional[Decimal] = None
    lot_size: Optional[Decimal] = None
    
    # Session information
    session_tradable: bool = True
    supported_sessions: list[TradingSession] = []
    
    # Risk information
    marginable: bool = False
    shortable: bool = False
    
    # Additional info
    market_data: Optional[Dict[str, Any]] = None


class MarketDataRequest(BaseModel):
    """Request model for real-time market data."""
    symbols: list[str] = Field(..., min_items=1, max_items=100)
    asset_types: Optional[list[AssetType]] = None
    include_extended_hours: bool = False
    
    @validator('symbols')
    def symbols_uppercase(cls, v):
        return [symbol.upper() for symbol in v]


class MarketDataResponse(BaseModel):
    """Response model for market data."""
    symbol: str
    asset_type: AssetType
    last_price: Optional[Decimal]
    bid_price: Optional[Decimal]
    ask_price: Optional[Decimal]
    bid_size: Optional[Decimal] = None
    ask_size: Optional[Decimal] = None
    volume: Optional[Decimal]
    timestamp: datetime
    
    # Daily statistics
    open_price: Optional[Decimal] = None
    high_price: Optional[Decimal] = None
    low_price: Optional[Decimal] = None
    prev_close: Optional[Decimal] = None
    change: Optional[Decimal] = None
    change_percent: Optional[Decimal] = None
    
    # Session information
    session: TradingSession = TradingSession.REGULAR
    market_open: bool = True