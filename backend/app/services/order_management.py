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
from ..core.database import get_async_session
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
    """
    
    def __init__(self):
        self.position_manager = PositionManager()
        self.alpaca_provider = AlpacaProvider()
    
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
        
        Args:
            account_id: Trading account ID
            symbol: Symbol to trade
            side: Buy or sell
            quantity: Number of shares/units
            order_type: Market, limit, stop, etc.
            limit_price: Limit price for limit orders
            stop_price: Stop price for stop orders
            time_in_force: Order duration
            strategy_id: Associated strategy (optional)
            take_profit_price: Take profit level for bracket orders
            stop_loss_price: Stop loss level for bracket orders
            tags: Additional metadata
            notes: Order notes
            
        Returns:
            Created order object
            
        Raises:
            OrderValidationError: If order validation fails
            InsufficientFundsError: If account lacks sufficient funds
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
            
            # Submit order for execution
            await self._submit_order(session, account, order)
            
            logger.info(f"Created order {order.id} for {quantity} {symbol} ({side})")
            return order
    
    async def cancel_order(self, order_id: UUID) -> bool:
        """
        Cancel an existing order.
        
        Args:
            order_id: Order ID to cancel
            
        Returns:
            True if successfully cancelled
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
            
            # Cancel with broker if live trading
            if order.account.account_type == TradingMode.LIVE and order.broker_order_id:
                try:
                    await self.alpaca_provider.cancel_order(order.broker_order_id)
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
    
    async def _submit_order(self, session: AsyncSession, account: TradingAccount, order: Order):
        """Submit order for execution (paper or live trading)."""
        if account.account_type == TradingMode.PAPER:
            # Paper trading - simulate immediate execution for market orders
            await self._execute_paper_order(session, order)
        else:
            # Live trading - submit to Alpaca
            await self._submit_live_order(session, account, order)
    
    async def _execute_paper_order(self, session: AsyncSession, order: Order):
        """Execute order in paper trading mode."""
        try:
            # For simplicity, execute market orders immediately at current market price
            if order.order_type == OrderType.MARKET:
                # Get current market price (mock for now)
                current_price = await self._get_current_price(order.symbol)
                fill_price = current_price
                
                # Create fill
                fill = OrderFill(
                    order_id=order.id,
                    quantity=order.quantity,
                    price=fill_price,
                    executed_at=datetime.now(timezone.utc)
                )
                session.add(fill)
                
                # Update order
                order.status = OrderStatus.FILLED
                order.filled_quantity = order.quantity
                order.avg_fill_price = fill_price
                order.filled_at = datetime.now(timezone.utc)
                order.submitted_at = datetime.now(timezone.utc)
                
                # Update position
                await self.position_manager.update_position_from_fill(session, fill)
                
                logger.info(f"Paper order {order.id} filled at {fill_price}")
            
            else:
                # For limit/stop orders, mark as submitted (would be handled by market simulation)
                order.status = OrderStatus.SUBMITTED
                order.submitted_at = datetime.now(timezone.utc)
                
        except Exception as e:
            logger.error(f"Failed to execute paper order {order.id}: {e}")
            order.status = OrderStatus.REJECTED
    
    async def _submit_live_order(self, session: AsyncSession, account: TradingAccount, order: Order):
        """Submit order to live broker (Alpaca)."""
        try:
            # Create Alpaca order request
            alpaca_order = await self.alpaca_provider.submit_order(
                symbol=order.symbol,
                qty=float(order.quantity),
                side=order.side.value,
                type=order.order_type.value,
                time_in_force=order.time_in_force.value,
                limit_price=float(order.limit_price) if order.limit_price else None,
                stop_price=float(order.stop_price) if order.stop_price else None,
                client_order_id=order.client_order_id
            )
            
            # Update order with broker ID
            order.broker_order_id = alpaca_order.id
            order.status = OrderStatus.SUBMITTED
            order.submitted_at = datetime.now(timezone.utc)
            
            logger.info(f"Submitted live order {order.id} to Alpaca: {alpaca_order.id}")
            
        except Exception as e:
            logger.error(f"Failed to submit live order {order.id}: {e}")
            order.status = OrderStatus.REJECTED
    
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
            # For buy orders, check buying power
            if not price:
                price = await self._get_current_price(symbol)
            
            required_capital = quantity * price
            position_size_ratio = required_capital / account.equity
            
            if position_size_ratio > account.max_position_size:
                raise OrderValidationError(f"Order exceeds maximum position size ({account.max_position_size * 100}%)")
            
            if required_capital > account.buying_power:
                raise InsufficientFundsError("Insufficient buying power")
    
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
        """Get current market price for symbol (mock implementation)."""
        # In a real implementation, this would fetch from market data provider
        # For now, return a mock price
        mock_prices = {
            "AAPL": Decimal("150.00"),
            "GOOGL": Decimal("2500.00"),
            "MSFT": Decimal("300.00"),
            "TSLA": Decimal("200.00"),
            "AMZN": Decimal("3000.00")
        }
        return mock_prices.get(symbol.upper(), Decimal("100.00"))