"""
Trading-related database models for Phase 7 implementation.
Includes models for trading accounts, orders, positions, and risk management.
"""

from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Optional, Dict, Any
from uuid import UUID, uuid4

from sqlalchemy import (
    Column, String, Integer, DateTime, Boolean, Text, 
    ForeignKey, Index, CheckConstraint, UniqueConstraint,
    DECIMAL, JSON
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ENUM
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from .base import Base


# Trading-specific enums
class TradingMode(str, Enum):
    PAPER = "paper"
    LIVE = "live"


class AccountStatus(str, Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"
    CLOSED = "closed"


class OrderType(str, Enum):
    MARKET = "market"
    LIMIT = "limit"
    STOP = "stop"
    STOP_LIMIT = "stop_limit"
    BRACKET = "bracket"


class OrderSide(str, Enum):
    BUY = "buy"
    SELL = "sell"


class OrderStatus(str, Enum):
    PENDING = "pending"
    SUBMITTED = "submitted"
    FILLED = "filled"
    PARTIALLY_FILLED = "partially_filled"
    CANCELLED = "cancelled"
    REJECTED = "rejected"
    EXPIRED = "expired"


class OrderTimeInForce(str, Enum):
    DAY = "day"
    GTC = "gtc"  # Good Till Cancelled
    IOC = "ioc"  # Immediate or Cancel
    FOK = "fok"  # Fill or Kill


class PositionSide(str, Enum):
    LONG = "long"
    SHORT = "short"
    FLAT = "flat"


class TradingAccount(Base):
    """Trading account model for managing paper and live trading accounts."""
    
    __tablename__ = "trading_accounts"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    user_id = Column(PG_UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"))
    
    # Account configuration
    account_type = Column(ENUM(TradingMode), nullable=False, default=TradingMode.PAPER)
    status = Column(ENUM(AccountStatus), nullable=False, default=AccountStatus.ACTIVE)
    broker = Column(String(50), nullable=False, default="alpaca")
    account_number = Column(String(100))
    
    # Encrypted API credentials
    api_key_hash = Column(String(255))
    secret_key_hash = Column(String(255))
    base_url = Column(String(255))
    
    # Account balances (primarily for paper trading)
    initial_balance = Column(DECIMAL(15, 2), default=Decimal("100000.00"))
    current_balance = Column(DECIMAL(15, 2), default=Decimal("100000.00"))
    buying_power = Column(DECIMAL(15, 2), default=Decimal("100000.00"))
    equity = Column(DECIMAL(15, 2), default=Decimal("100000.00"))
    
    # Risk management settings
    max_position_size = Column(DECIMAL(10, 4), default=Decimal("0.10"))  # 10% max per position
    daily_loss_limit = Column(DECIMAL(15, 2), default=Decimal("5000.00"))
    max_open_positions = Column(Integer, default=10)
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    last_sync_at = Column(DateTime(timezone=True))
    
    # Relationships
    orders = relationship("Order", back_populates="account", cascade="all, delete-orphan")
    positions = relationship("Position", back_populates="account", cascade="all, delete-orphan")
    risk_events = relationship("RiskEvent", back_populates="account", cascade="all, delete-orphan")
    
    # Constraints
    __table_args__ = (
        UniqueConstraint("user_id", "account_type", name="unique_user_account_type"),
        Index("idx_trading_accounts_user", "user_id"),
        Index("idx_trading_accounts_type", "account_type"),
    )


class Order(Base):
    """Order model for tracking all trading orders."""
    
    __tablename__ = "orders"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    account_id = Column(PG_UUID(as_uuid=True), ForeignKey("trading_accounts.id", ondelete="CASCADE"), nullable=False)
    strategy_id = Column(PG_UUID(as_uuid=True), ForeignKey("strategies.id", ondelete="SET NULL"))
    
    # Order identification
    broker_order_id = Column(String(100))  # External broker order ID
    client_order_id = Column(String(100), unique=True)
    
    # Order details
    symbol = Column(String(20), nullable=False)
    asset_type = Column(ENUM("stock", "option", "crypto", "forex", name="asset_type"), nullable=False, default="stock")
    side = Column(ENUM(OrderSide), nullable=False)
    order_type = Column(ENUM(OrderType), nullable=False)
    time_in_force = Column(ENUM(OrderTimeInForce), default=OrderTimeInForce.DAY)
    
    # Quantities and prices
    quantity = Column(DECIMAL(12, 4), nullable=False)
    filled_quantity = Column(DECIMAL(12, 4), default=Decimal("0"))
    remaining_quantity = Column(DECIMAL(12, 4))
    
    # Price levels
    limit_price = Column(DECIMAL(12, 4))
    stop_price = Column(DECIMAL(12, 4))
    trail_amount = Column(DECIMAL(12, 4))
    trail_percent = Column(DECIMAL(8, 4))
    
    # Bracket order fields
    take_profit_price = Column(DECIMAL(12, 4))
    stop_loss_price = Column(DECIMAL(12, 4))
    parent_order_id = Column(PG_UUID(as_uuid=True), ForeignKey("orders.id"))
    
    # Order status and execution
    status = Column(ENUM(OrderStatus), nullable=False, default=OrderStatus.PENDING)
    avg_fill_price = Column(DECIMAL(12, 4))
    commission = Column(DECIMAL(8, 4), default=Decimal("0"))
    
    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    submitted_at = Column(DateTime(timezone=True))
    filled_at = Column(DateTime(timezone=True))
    cancelled_at = Column(DateTime(timezone=True))
    
    # Metadata
    notes = Column(Text)
    tags = Column(JSON)
    
    # Relationships
    account = relationship("TradingAccount", back_populates="orders")
    strategy = relationship("Strategy", back_populates="orders")
    fills = relationship("OrderFill", back_populates="order", cascade="all, delete-orphan")
    child_orders = relationship("Order", backref="parent_order", remote_side=[id])
    position_history = relationship("PositionHistory", back_populates="order")
    
    # Constraints
    __table_args__ = (
        CheckConstraint("quantity > 0", name="positive_quantity"),
        CheckConstraint("limit_price IS NULL OR limit_price > 0", name="valid_limit_price"),
        CheckConstraint("stop_price IS NULL OR stop_price > 0", name="valid_stop_price"),
        Index("idx_orders_account", "account_id"),
        Index("idx_orders_strategy", "strategy_id"),
        Index("idx_orders_symbol", "symbol"),
        Index("idx_orders_status", "status"),
        Index("idx_orders_created", "created_at"),
        Index("idx_orders_broker_id", "broker_order_id"),
    )


class OrderFill(Base):
    """Order fill/execution model for tracking partial and complete fills."""
    
    __tablename__ = "order_fills"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    order_id = Column(PG_UUID(as_uuid=True), ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    broker_fill_id = Column(String(100))
    
    quantity = Column(DECIMAL(12, 4), nullable=False)
    price = Column(DECIMAL(12, 4), nullable=False)
    commission = Column(DECIMAL(8, 4), default=Decimal("0"))
    
    executed_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    order = relationship("Order", back_populates="fills")
    
    # Constraints
    __table_args__ = (
        CheckConstraint("quantity > 0", name="positive_fill_quantity"),
        CheckConstraint("price > 0", name="positive_fill_price"),
        Index("idx_order_fills_order", "order_id"),
        Index("idx_order_fills_executed", "executed_at"),
    )


class Position(Base):
    """Position model for tracking current holdings."""
    
    __tablename__ = "positions"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    account_id = Column(PG_UUID(as_uuid=True), ForeignKey("trading_accounts.id", ondelete="CASCADE"), nullable=False)
    strategy_id = Column(PG_UUID(as_uuid=True), ForeignKey("strategies.id", ondelete="SET NULL"))
    
    symbol = Column(String(20), nullable=False)
    asset_type = Column(ENUM("stock", "option", "crypto", "forex", name="asset_type"), nullable=False, default="stock")
    side = Column(ENUM(PositionSide), nullable=False, default=PositionSide.FLAT)
    
    # Position quantities
    quantity = Column(DECIMAL(12, 4), nullable=False, default=Decimal("0"))
    available_quantity = Column(DECIMAL(12, 4), nullable=False, default=Decimal("0"))
    
    # Cost basis and P&L
    avg_entry_price = Column(DECIMAL(12, 4))
    cost_basis = Column(DECIMAL(15, 2))
    market_value = Column(DECIMAL(15, 2))
    unrealized_pnl = Column(DECIMAL(15, 2), default=Decimal("0"))
    realized_pnl = Column(DECIMAL(15, 2), default=Decimal("0"))
    
    # Current market data
    current_price = Column(DECIMAL(12, 4))
    last_price_update = Column(DateTime(timezone=True))
    
    # Position management
    stop_loss_price = Column(DECIMAL(12, 4))
    take_profit_price = Column(DECIMAL(12, 4))
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    closed_at = Column(DateTime(timezone=True))
    
    # Relationships
    account = relationship("TradingAccount", back_populates="positions")
    strategy = relationship("Strategy", back_populates="positions")
    history = relationship("PositionHistory", back_populates="position", cascade="all, delete-orphan")
    
    # Constraints
    __table_args__ = (
        UniqueConstraint("account_id", "symbol", name="unique_account_symbol"),
        CheckConstraint("avg_entry_price IS NULL OR avg_entry_price > 0", name="valid_avg_entry_price"),
        Index("idx_positions_account", "account_id"),
        Index("idx_positions_strategy", "strategy_id"),
        Index("idx_positions_symbol", "symbol"),
        Index("idx_positions_side", "side"),
        Index("idx_positions_updated", "updated_at"),
    )


class PositionHistory(Base):
    """Position history model for tracking position changes over time."""
    
    __tablename__ = "position_history"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    position_id = Column(PG_UUID(as_uuid=True), ForeignKey("positions.id", ondelete="CASCADE"), nullable=False)
    
    # Snapshot of position at point in time
    quantity_before = Column(DECIMAL(12, 4))
    quantity_after = Column(DECIMAL(12, 4))
    avg_price_before = Column(DECIMAL(12, 4))
    avg_price_after = Column(DECIMAL(12, 4))
    
    # Change details
    change_type = Column(String(20), nullable=False)  # 'open', 'increase', 'decrease', 'close'
    change_quantity = Column(DECIMAL(12, 4))
    change_price = Column(DECIMAL(12, 4))
    
    # Related order
    order_id = Column(PG_UUID(as_uuid=True), ForeignKey("orders.id"))
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    position = relationship("Position", back_populates="history")
    order = relationship("Order", back_populates="position_history")
    
    # Constraints
    __table_args__ = (
        Index("idx_position_history_position", "position_id"),
        Index("idx_position_history_created", "created_at"),
    )


class RiskEvent(Base):
    """Risk event model for tracking risk management alerts and violations."""
    
    __tablename__ = "risk_events"
    
    id = Column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    account_id = Column(PG_UUID(as_uuid=True), ForeignKey("trading_accounts.id", ondelete="CASCADE"), nullable=False)
    
    event_type = Column(String(50), nullable=False)  # 'position_limit', 'daily_loss', 'margin_call', etc.
    severity = Column(String(20), nullable=False)  # 'warning', 'critical', 'emergency'
    
    description = Column(Text)
    data = Column(JSON)
    
    resolved = Column(Boolean, default=False)
    resolved_at = Column(DateTime(timezone=True))
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    account = relationship("TradingAccount", back_populates="risk_events")
    
    # Constraints
    __table_args__ = (
        Index("idx_risk_events_account", "account_id"),
        Index("idx_risk_events_type", "event_type"),
        Index("idx_risk_events_severity", "severity"),
        Index("idx_risk_events_resolved", "resolved", "created_at"),
    )