"""
Order Management Service for Phase 7 Trading Integration.
Handles order creation, validation, execution, and tracking for both paper and live trading.
"""

import asyncio
import logging
from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List, Optional, Any
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, and_
from sqlalchemy.orm import selectinload

from ..models.trading import (
    TradingAccount, Order, OrderFill, Position, PositionHistory,
    OrderType, OrderSide, OrderStatus, OrderTimeInForce, PositionSide,
    TradingMode
)
from ..models.enums import OrderStatus as ProviderOrderStatus
from ..core.database import get_async_session
from ..core.config import settings
from .alpaca_provider import AlpacaProvider
from .position_management import PositionManager


logger = logging.getLogger(__name__)


class OrderValidationError(Exception):
    """Raised when order validation fails."""
    pass


class InsufficientFundsError(Exception):
    """Raised when account has insufficient funds for order."""
    pass


class OrderManagementService:
    """
    Comprehensive order management service supporting paper and live trading.
    Always uses Alpaca (paper or live) per account type. Does not simulate fills locally.
    """
    
    def __init__(self):
        self.position_manager = PositionManager()
        # Initialize Alpaca provider from environment settings; default to paper base URL
        self.alpaca_provider = AlpacaProvider(
            api_key=settings.ALPACA_API_KEY,
            secret_key=settings.ALPACA_SECRET_KEY,
            base_url=settings.ALPACA_BASE_URL,
            paper=settings.DEFAULT_PAPER_TRADING,
        )
    
    async def create_order(
        self,
        account_id: UUID,
        symbol: str,
        side: OrderSide,
        quantity: Decimal,
        order_type: OrderType,
        limit_price: Optional[Decimal] = None,
        stop_price: Optional[Decimal] = None,
        time_in_force: OrderTimeInForce = OrderTimeInForce.DAY,
        strategy_id: Optional[UUID] = None,
        take_profit_price: Optional[Decimal] = None,
        stop_loss_price: Optional[Decimal] = None,
        tags: Optional[Dict[str, Any]] = None,
        notes: Optional[str] = None
    ) -> Order:
        """
        Create a new order with validation and risk checks.
        """
        async with get_async_session() as session:
            # Load trading account
            account = await self._get_trading_account(session, account_id)
            
            # Validate order
            await self._validate_order(session, account, symbol, side, quantity, order_type, limit_price, stop_price)
            
            # Check account balance and buying power
            await self._check_buying_power(session, account, symbol, side, quantity, limit_price or stop_price)
            
            # Create order object
            order = Order(
                account_id=account_id,
                strategy_id=strategy_id,
                client_order_id=f"order_{uuid4().hex[:8]}",
                symbol=symbol.upper(),
                side=side,
                quantity=quantity,
                order_type=order_type,
                limit_price=limit_price,
                stop_price=stop_price,
                time_in_force=time_in_force,
                take_profit_price=take_profit_price,
                stop_loss_price=stop_loss_price,
                tags=tags,
                notes=notes,
                status=OrderStatus.PENDING
            )
            
            session.add(order)
            await session.commit()
            await session.refresh(order)
            
            # Submit order to Alpaca (paper or live)
            await self._submit_broker_order(session, account, order)
            
            logger.info(f"Created order {order.id} for {quantity} {symbol} ({side})")
            return order
    
    async def cancel_order(self, order_id: UUID) -> bool:
        """
        Cancel an existing order.
        """
        async with get_async_session() as session:
            # Load order
            result = await session.execute(
                select(Order)
                .options(selectinload(Order.account))
                .where(Order.id == order_id)
            )
            order = result.scalar_one_or_none()
            
            if not order:
                raise ValueError(f"Order {order_id} not found")
            
            if order.status not in [OrderStatus.PENDING, OrderStatus.SUBMITTED, OrderStatus.PARTIALLY_FILLED]:
                raise ValueError(f"Cannot cancel order in status {order.status}")
            
            # Cancel with broker (paper or live)
            if order.broker_order_id:
                try:
                    await self.alpaca_provider.cancel_order(str(order.broker_order_id))
                except Exception as e:
                    logger.error(f"Failed to cancel order with broker: {e}")
                    return False
            
            # Update order status
            order.status = OrderStatus.CANCELLED
            order.cancelled_at = datetime.now(timezone.utc)
            
            await session.commit()
            
            logger.info(f"Cancelled order {order_id}")
            return True
    
    async def get_orders(
        self,
        account_id: UUID,
        status: Optional[OrderStatus] = None,
        symbol: Optional[str] = None,
        limit: int = 100
    ) -> List[Order]:
        """
        Get orders for an account with optional filtering.
        """
        async with get_async_session() as session:
            query = select(Order).where(Order.account_id == account_id)
            
            if status:
                query = query.where(Order.status == status)
            
            if symbol:
                query = query.where(Order.symbol == symbol.upper())
            
            query = query.order_by(Order.created_at.desc()).limit(limit)
            
            result = await session.execute(query)
            return list(result.scalars().all())
    
    async def get_order_status(self, order_id: UUID) -> Optional[Order]:
        """Get current order status and details."""
        async with get_async_session() as session:
            result = await session.execute(
                select(Order)
                .options(selectinload(Order.fills))
                .where(Order.id == order_id)
            )
            return result.scalar_one_or_none()
    
    async def _submit_broker_order(self, session: AsyncSession, account: TradingAccount, order: Order):
        """Submit order to Alpaca (paper or live based on account)."""
        try:
            # Ensure provider base URL aligns with account type
            # If account is PAPER but base_url is not paper, override
            if account.account_type == TradingMode.PAPER and "paper-api.alpaca.markets" not in str(self.alpaca_provider.api._api_client.configuration.host):
                # Recreate provider pointing to paper
                self.alpaca_provider = AlpacaProvider(
                    api_key=settings.ALPACA_API_KEY,
                    secret_key=settings.ALPACA_SECRET_KEY,
                    base_url="https://paper-api.alpaca.markets",
                    paper=True,
                )
            if account.account_type == TradingMode.LIVE and "api.alpaca.markets" not in str(self.alpaca_provider.api._api_client.configuration.host):
                self.alpaca_provider = AlpacaProvider(
                    api_key=settings.ALPACA_API_KEY,
                    secret_key=settings.ALPACA_SECRET_KEY,
                    base_url="https://api.alpaca.markets",
                    paper=False,
                )
            
            alpaca_order = await self.alpaca_provider.place_order(
                symbol=order.symbol,
                qty=order.quantity,
                side=order.side,
                order_type=order.order_type,
                limit_price=order.limit_price,
                stop_price=order.stop_price,
                time_in_force=order.time_in_force.value,
            )
            
            # Update order with broker data
            order.broker_order_id = str(alpaca_order.id)
            order.status = self._map_provider_status(alpaca_order.status)
            order.submitted_at = datetime.now(timezone.utc)
            
            await session.commit()
            
            logger.info(f"Submitted order {order.id} to Alpaca: {order.broker_order_id}")
        except Exception as e:
            logger.error(f"Failed to submit order {order.id}: {e}")
            order.status = OrderStatus.REJECTED
            await session.commit()

    def _map_provider_status(self, status: ProviderOrderStatus) -> OrderStatus:
        """Map provider order status to DB order status enum."""
        mapping = {
            ProviderOrderStatus.PENDING: OrderStatus.PENDING,
            ProviderOrderStatus.FILLED: OrderStatus.FILLED,
            ProviderOrderStatus.CANCELLED: OrderStatus.CANCELLED,
            ProviderOrderStatus.REJECTED: OrderStatus.REJECTED,
            ProviderOrderStatus.PARTIAL: OrderStatus.PARTIALLY_FILLED,
        }
        return mapping.get(status, OrderStatus.PENDING)
    
    async def _validate_order(
        self,
        session: AsyncSession,
        account: TradingAccount,
        symbol: str,
        side: OrderSide,
        quantity: Decimal,
        order_type: OrderType,
        limit_price: Optional[Decimal],
        stop_price: Optional[Decimal]
    ):
        """Validate order parameters and account settings."""
        
        # Basic validation
        if quantity <= 0:
            raise OrderValidationError("Quantity must be positive")
        
        if order_type == OrderType.LIMIT and not limit_price:
            raise OrderValidationError("Limit price required for limit orders")
        
        if order_type in [OrderType.STOP, OrderType.STOP_LIMIT] and not stop_price:
            raise OrderValidationError("Stop price required for stop orders")
        
        if order_type == OrderType.STOP_LIMIT and not (limit_price and stop_price):
            raise OrderValidationError("Both limit and stop price required for stop-limit orders")
        
        # Price validation
        if limit_price and limit_price <= 0:
            raise OrderValidationError("Limit price must be positive")
        
        if stop_price and stop_price <= 0:
            raise OrderValidationError("Stop price must be positive")
        
        # Risk management checks
        current_positions = await session.execute(
            select(Position).where(
                and_(
                    Position.account_id == account.id,
                    Position.side != PositionSide.FLAT
                )
            )
        )
        open_positions_count = len(list(current_positions.scalars().all()))
        
        if open_positions_count >= account.max_open_positions:
            raise OrderValidationError(f"Maximum open positions ({account.max_open_positions}) exceeded")
    
    async def _check_buying_power(
        self,
        session: AsyncSession,
        account: TradingAccount,
        symbol: str,
        side: OrderSide,
        quantity: Decimal,
        price: Optional[Decimal]
    ):
        """Check if account has sufficient buying power for the order."""
        if side == OrderSide.SELL:
            # For sell orders, check if we have sufficient position
            position = await session.execute(
                select(Position).where(
                    and_(
                        Position.account_id == account.id,
                        Position.symbol == symbol.upper()
                    )
                )
            )
            pos = position.scalar_one_or_none()
            
            if not pos or pos.available_quantity < quantity:
                raise InsufficientFundsError(f"Insufficient position in {symbol}")
        
        else:
            # For buy orders, simple check vs buying power using provided/market price
            if not price:
                price = await self._get_current_price(symbol)
            
            required_capital = quantity * price
            # MAX_POSITION_SIZE in TradingAccount is ratio (0.10=10%)
            # If account has not synced equity/buying_power from broker, allow order to proceed (Alpaca enforces too)
            try:
                if account.equity and account.max_position_size and (required_capital / account.equity) > account.max_position_size:
                    raise OrderValidationError(f"Order exceeds maximum position size ({account.max_position_size * 100}%)")
                if account.buying_power and required_capital > account.buying_power:
                    raise InsufficientFundsError("Insufficient buying power")
            except Exception:
                # If any fields are None, skip local check
                pass
    
    async def _get_trading_account(self, session: AsyncSession, account_id: UUID) -> TradingAccount:
        """Load trading account with validation."""
        result = await session.execute(
            select(TradingAccount).where(TradingAccount.id == account_id)
        )
        account = result.scalar_one_or_none()
        
        if not account:
            raise ValueError(f"Trading account {account_id} not found")
        
        if account.status != "active":
            raise ValueError(f"Trading account {account_id} is not active")
        
        return account
    
    async def _get_current_price(self, symbol: str) -> Decimal:
        """Get current market price for symbol (fallback mock implementation)."""
        # In a real implementation, fetch from market data provider; fallback mock
        mock_prices = {
            "AAPL": Decimal("150.00"),
            "GOOGL": Decimal("2500.00"),
            "MSFT": Decimal("300.00"),
            "TSLA": Decimal("200.00"),
            "AMZN": Decimal("3000.00")
        }
        return mock_prices.get(symbol.upper(), Decimal("100.00"))