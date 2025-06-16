"""
Analyst Data Models for Week 17 implementation.
Supports analyst ratings, price targets, and consensus calculations.
"""

from datetime import datetime, date
from decimal import Decimal
from enum import Enum
from typing import Optional, List
from uuid import UUID

from sqlalchemy import Column, String, DateTime, Boolean, Text, DECIMAL, Date, Integer
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM, JSONB
from sqlalchemy.sql import func
from pydantic import BaseModel, Field, validator

from .base import Base


# Analyst rating enums
class AnalystRating(str, Enum):
    STRONG_BUY = "strong_buy"
    BUY = "buy" 
    HOLD = "hold"
    SELL = "sell"
    STRONG_SELL = "strong_sell"


class RatingChange(str, Enum):
    UPGRADE = "upgrade"
    DOWNGRADE = "downgrade"
    INITIATE = "initiate"
    REITERATE = "reiterate"
    MAINTAIN = "maintain"


class AnalystFirm(Base):
    """Analyst firms and research providers."""
    
    __tablename__ = "analyst_firms"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    name = Column(String(255), unique=True, nullable=False)
    short_name = Column(String(100))
    
    # Firm information
    website = Column(String(255))
    headquarters = Column(String(255))
    founded_year = Column(Integer)
    
    # Performance metrics
    accuracy_score = Column(DECIMAL(5, 4))  # 0.0 to 1.0
    bias_score = Column(DECIMAL(5, 4))      # -1.0 to 1.0 (negative = bearish)
    total_ratings = Column(Integer, default=0)
    active_coverage = Column(Integer, default=0)
    
    # Metadata
    active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    def __repr__(self):
        return f"<AnalystFirm(name='{self.name}')>"


class Analyst(Base):
    """Individual analysts."""
    
    __tablename__ = "analysts"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    name = Column(String(255), nullable=False)
    firm_id = Column(PG_UUID(as_uuid=True), nullable=False, index=True)
    
    # Analyst information
    title = Column(String(255))
    email = Column(String(255))
    phone = Column(String(50))
    
    # Performance metrics
    accuracy_score = Column(DECIMAL(5, 4))  # 0.0 to 1.0
    star_rating = Column(DECIMAL(3, 2))     # 1.0 to 5.0
    experience_years = Column(Integer)
    
    # Coverage
    sectors_covered = Column(JSONB)  # Array of sectors
    stocks_covered = Column(Integer, default=0)
    
    # Activity
    active = Column(Boolean, default=True)
    last_rating_date = Column(Date)
    
    # Metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    def __repr__(self):
        return f"<Analyst(name='{self.name}')>"


class AnalystRatingRecord(Base):
    """Individual analyst ratings and recommendations."""
    
    __tablename__ = "analyst_ratings"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    symbol = Column(String(50), nullable=False, index=True)
    analyst_id = Column(PG_UUID(as_uuid=True), nullable=False, index=True)
    firm_id = Column(PG_UUID(as_uuid=True), nullable=False, index=True)
    
    # Rating information
    rating = Column(ENUM(AnalystRating), nullable=False)
    previous_rating = Column(ENUM(AnalystRating))
    rating_change = Column(ENUM(RatingChange))
    
    # Price targets
    price_target = Column(DECIMAL(12, 4))
    previous_price_target = Column(DECIMAL(12, 4))
    price_target_change = Column(DECIMAL(12, 4))
    
    # Context
    current_price = Column(DECIMAL(12, 4))  # Price when rating was issued
    upside_potential = Column(DECIMAL(8, 4))  # Percentage upside to target
    
    # Rating details
    rating_date = Column(Date, nullable=False, index=True)
    headline = Column(String(500))
    summary = Column(Text)
    reasoning = Column(Text)
    
    # Research report
    report_title = Column(String(500))
    report_url = Column(String(1000))
    report_date = Column(Date)
    
    # Performance tracking
    accuracy_1m = Column(DECIMAL(8, 4))   # 1-month accuracy
    accuracy_3m = Column(DECIMAL(8, 4))   # 3-month accuracy
    accuracy_6m = Column(DECIMAL(8, 4))   # 6-month accuracy
    accuracy_12m = Column(DECIMAL(8, 4))  # 12-month accuracy
    
    # Metadata
    source = Column(String(100))  # Data source (bloomberg, refinitiv, etc.)
    confidence_level = Column(DECIMAL(5, 4))  # Analyst confidence 0.0-1.0
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    def __repr__(self):
        return f"<AnalystRating(symbol='{self.symbol}', rating='{self.rating}')>"


class ConsensusRating(Base):
    """Consensus analyst ratings and aggregated data."""
    
    __tablename__ = "consensus_ratings"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    symbol = Column(String(50), unique=True, nullable=False, index=True)
    
    # Consensus metrics
    consensus_rating = Column(ENUM(AnalystRating))
    consensus_score = Column(DECIMAL(5, 4))  # Numeric score (1.0=strong_buy, 5.0=strong_sell)
    
    # Rating distribution
    strong_buy_count = Column(Integer, default=0)
    buy_count = Column(Integer, default=0)
    hold_count = Column(Integer, default=0)
    sell_count = Column(Integer, default=0)
    strong_sell_count = Column(Integer, default=0)
    total_ratings = Column(Integer, default=0)
    
    # Price targets
    average_price_target = Column(DECIMAL(12, 4))
    median_price_target = Column(DECIMAL(12, 4))
    high_price_target = Column(DECIMAL(12, 4))
    low_price_target = Column(DECIMAL(12, 4))
    price_target_count = Column(Integer, default=0)
    
    # Consensus changes
    rating_trend = Column(String(20))  # "improving", "deteriorating", "stable"
    ratings_upgrades_1m = Column(Integer, default=0)
    ratings_downgrades_1m = Column(Integer, default=0)
    
    # Performance metrics
    average_accuracy = Column(DECIMAL(5, 4))
    price_target_accuracy = Column(DECIMAL(5, 4))
    
    # Timestamps
    last_updated = Column(DateTime(timezone=True), nullable=False)
    next_update = Column(DateTime(timezone=True))
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    
    def __repr__(self):
        return f"<ConsensusRating(symbol='{self.symbol}', rating='{self.consensus_rating}')>"


class RatingHistory(Base):
    """Historical consensus rating changes."""
    
    __tablename__ = "rating_history"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    symbol = Column(String(50), nullable=False, index=True)
    
    # Historical data point
    date = Column(Date, nullable=False, index=True)
    consensus_rating = Column(ENUM(AnalystRating))
    consensus_score = Column(DECIMAL(5, 4))
    average_price_target = Column(DECIMAL(12, 4))
    total_ratings = Column(Integer)
    
    # Price context
    stock_price = Column(DECIMAL(12, 4))
    market_cap = Column(DECIMAL(20, 2))
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    def __repr__(self):
        return f"<RatingHistory(symbol='{self.symbol}', date='{self.date}')>"


# Pydantic models for API requests/responses
class AnalystRatingRequest(BaseModel):
    """Request model for creating analyst rating."""
    symbol: str = Field(..., min_length=1, max_length=50)
    analyst_id: UUID
    rating: AnalystRating
    price_target: Optional[Decimal] = None
    headline: Optional[str] = Field(None, max_length=500)
    summary: Optional[str] = None
    rating_date: date
    
    @validator('symbol')
    def symbol_uppercase(cls, v):
        return v.upper()


class AnalystRatingResponse(BaseModel):
    """Response model for analyst rating."""
    id: UUID
    symbol: str
    analyst_name: Optional[str]
    firm_name: Optional[str]
    rating: AnalystRating
    price_target: Optional[Decimal]
    current_price: Optional[Decimal]
    upside_potential: Optional[Decimal]
    rating_date: date
    headline: Optional[str]
    summary: Optional[str]
    
    class Config:
        orm_mode = True


class ConsensusRatingResponse(BaseModel):
    """Response model for consensus rating."""
    symbol: str
    consensus_rating: Optional[AnalystRating]
    consensus_score: Optional[Decimal]
    
    # Rating distribution
    strong_buy_count: int
    buy_count: int
    hold_count: int
    sell_count: int
    strong_sell_count: int
    total_ratings: int
    
    # Price targets
    average_price_target: Optional[Decimal]
    median_price_target: Optional[Decimal]
    high_price_target: Optional[Decimal]
    low_price_target: Optional[Decimal]
    
    # Performance
    average_accuracy: Optional[Decimal]
    rating_trend: Optional[str]
    
    last_updated: datetime
    
    class Config:
        orm_mode = True


class RatingSummaryRequest(BaseModel):
    """Request model for rating summary."""
    symbols: List[str] = Field(..., min_items=1, max_items=50)
    include_history: bool = False
    days_back: int = Field(30, ge=1, le=365)
    
    @validator('symbols')
    def symbols_uppercase(cls, v):
        return [symbol.upper() for symbol in v]


class RatingTrendAnalysis(BaseModel):
    """Rating trend analysis response."""
    symbol: str
    trend_direction: str  # "bullish", "bearish", "neutral"
    trend_strength: Decimal  # 0.0 to 1.0
    upgrades_count: int
    downgrades_count: int
    net_change: int
    
    # Recent changes
    recent_upgrades: List[AnalystRatingResponse]
    recent_downgrades: List[AnalystRatingResponse]
    
    # Price performance vs ratings
    rating_price_correlation: Optional[Decimal]


class PriceTargetAnalysis(BaseModel):
    """Price target analysis response."""
    symbol: str
    current_price: Decimal
    average_price_target: Decimal
    median_price_target: Decimal
    upside_to_average: Decimal
    upside_to_median: Decimal
    
    # Target distribution
    targets_above_current: int
    targets_below_current: int
    target_spread: Decimal  # High - Low
    
    # Accuracy metrics
    historical_accuracy: Optional[Decimal]
    average_miss_percentage: Optional[Decimal]


class AnalystPerformanceMetrics(BaseModel):
    """Analyst performance metrics."""
    analyst_id: UUID
    analyst_name: str
    firm_name: str
    
    # Performance scores
    overall_accuracy: Decimal
    price_target_accuracy: Decimal
    timing_score: Decimal
    
    # Activity metrics
    total_ratings: int
    ratings_this_year: int
    stocks_covered: int
    
    # Success rates
    successful_upgrades: Decimal
    successful_downgrades: Decimal
    
    # Rankings
    firm_rank: Optional[int]
    sector_rank: Optional[int]
    overall_rank: Optional[int]