"""
Position Management Service for Phase 7 Trading Integration.
Handles position tracking, P&L calculations, and position updates from order fills.
"""

import logging
from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List, Optional, Tuple
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, and_, func
from sqlalchemy.orm import selectinload

from ..models.trading import (
    Position, PositionHistory, OrderFill, Order, TradingAccount,
    PositionSide, OrderSide
)


logger = logging.getLogger(__name__)


class PositionManager:
    """
    Manages trading positions, including creation, updates, and P&L calculations.
    """
    
    async def update_position_from_fill(self, session: AsyncSession, fill: OrderFill) -> Position:
        """
        Update position based on order fill.
        
        Args:
            session: Database session
            fill: Order fill to process
            
        Returns:
            Updated position
        """
        # Load the order and account info
        result = await session.execute(
            select(Order)
            .options(selectinload(Order.account))
            .where(Order.id == fill.order_id)
        )
        order = result.scalar_one()
        
        # Get or create position
        position = await self._get_or_create_position(
            session, 
            order.account_id, 
            order.symbol, 
            order.strategy_id
        )
        
        # Calculate position changes
        old_quantity = position.quantity
        old_avg_price = position.avg_entry_price
        
        # Update position based on order side
        if order.side == OrderSide.BUY:
            new_quantity = position.quantity + fill.quantity
            
            # Calculate new average entry price
            if position.quantity == 0:
                new_avg_price = fill.price
            else:
                total_cost = (position.quantity * position.avg_entry_price) + (fill.quantity * fill.price)
                new_avg_price = total_cost / new_quantity
            
            position.quantity = new_quantity
            position.available_quantity = new_quantity
            position.avg_entry_price = new_avg_price
            position.side = PositionSide.LONG
            
        else:  # SELL
            new_quantity = position.quantity - fill.quantity
            
            # Calculate realized P&L
            if position.avg_entry_price:
                realized_pnl = fill.quantity * (fill.price - position.avg_entry_price) - fill.commission
                position.realized_pnl += realized_pnl
                
                # Update account balance for paper trading
                await self._update_account_balance(session, order.account, realized_pnl)
            
            position.quantity = new_quantity
            position.available_quantity = new_quantity
            
            if new_quantity == 0:
                position.side = PositionSide.FLAT
                position.avg_entry_price = None
                position.cost_basis = None
                position.closed_at = datetime.now(timezone.utc)
        
        # Update cost basis
        if position.quantity > 0 and position.avg_entry_price:
            position.cost_basis = position.quantity * position.avg_entry_price
        
        # Update market value and unrealized P&L
        await self._update_market_value(session, position)
        
        # Create position history entry
        await self._create_position_history(
            session,
            position,
            old_quantity,
            old_avg_price,
            fill
        )
        
        position.updated_at = datetime.now(timezone.utc)
        
        logger.info(
            f"Updated position {position.id}: {position.symbol} "
            f"{old_quantity} -> {position.quantity} @ {position.avg_entry_price}"
        )
        
        return position
    
    async def get_positions(
        self,
        account_id: UUID,
        symbol: Optional[str] = None,
        include_closed: bool = False
    ) -> List[Position]:
        """
        Get positions for an account.
        
        Args:
            account_id: Trading account ID
            symbol: Optional symbol filter
            include_closed: Whether to include closed positions
            
        Returns:
            List of positions
        """
        async with session() as session:
            query = select(Position).where(Position.account_id == account_id)
            
            if symbol:
                query = query.where(Position.symbol == symbol.upper())
            
            if not include_closed:
                query = query.where(Position.side != PositionSide.FLAT)
            
            query = query.order_by(Position.updated_at.desc())
            
            result = await session.execute(query)
            return list(result.scalars().all())
    
    async def get_position_summary(self, account_id: UUID) -> Dict[str, any]:
        """
        Get position summary for an account.
        
        Returns:
            Dictionary with position metrics
        """
        async with session() as session:
            # Get all active positions
            result = await session.execute(
                select(Position).where(
                    and_(
                        Position.account_id == account_id,
                        Position.side != PositionSide.FLAT
                    )
                )
            )
            positions = list(result.scalars().all())
            
            total_market_value = sum(pos.market_value or Decimal("0") for pos in positions)
            total_unrealized_pnl = sum(pos.unrealized_pnl or Decimal("0") for pos in positions)
            total_realized_pnl = sum(pos.realized_pnl or Decimal("0") for pos in positions)
            
            return {
                "total_positions": len(positions),
                "total_market_value": total_market_value,
                "total_unrealized_pnl": total_unrealized_pnl,
                "total_realized_pnl": total_realized_pnl,
                "total_pnl": total_unrealized_pnl + total_realized_pnl,
                "positions": [
                    {
                        "symbol": pos.symbol,
                        "quantity": pos.quantity,
                        "side": pos.side,
                        "avg_entry_price": pos.avg_entry_price,
                        "current_price": pos.current_price,
                        "market_value": pos.market_value,
                        "unrealized_pnl": pos.unrealized_pnl,
                        "unrealized_pnl_percent": (
                            (pos.unrealized_pnl / pos.cost_basis * 100) 
                            if pos.cost_basis and pos.cost_basis != 0 else Decimal("0")
                        )
                    }
                    for pos in positions
                ]
            }
    
    async def update_market_prices(self, account_id: UUID, price_data: Dict[str, Decimal]):
        """
        Update current prices for all positions and recalculate P&L.
        
        Args:
            account_id: Trading account ID
            price_data: Dictionary of symbol -> current_price
        """
        async with session() as session:
            # Get all active positions
            result = await session.execute(
                select(Position).where(
                    and_(
                        Position.account_id == account_id,
                        Position.side != PositionSide.FLAT
                    )
                )
            )
            positions = list(result.scalars().all())
            
            for position in positions:
                if position.symbol in price_data:
                    position.current_price = price_data[position.symbol]
                    await self._update_market_value(session, position)
                    position.last_price_update = datetime.now(timezone.utc)
            
            await session.commit()
    
    async def _get_or_create_position(
        self,
        session: AsyncSession,
        account_id: UUID,
        symbol: str,
        strategy_id: Optional[UUID]
    ) -> Position:
        """Get existing position or create new one."""
        result = await session.execute(
            select(Position).where(
                and_(
                    Position.account_id == account_id,
                    Position.symbol == symbol.upper()
                )
            )
        )
        position = result.scalar_one_or_none()
        
        if not position:
            position = Position(
                account_id=account_id,
                strategy_id=strategy_id,
                symbol=symbol.upper(),
                quantity=Decimal("0"),
                available_quantity=Decimal("0"),
                side=PositionSide.FLAT,
                unrealized_pnl=Decimal("0"),
                realized_pnl=Decimal("0")
            )
            session.add(position)
            await session.flush()  # Get the ID
        
        return position
    
    async def _update_market_value(self, session: AsyncSession, position: Position):
        """Update market value and unrealized P&L for position."""
        if position.quantity == 0 or position.side == PositionSide.FLAT:
            position.market_value = Decimal("0")
            position.unrealized_pnl = Decimal("0")
            return
        
        # Get current price (in real implementation, fetch from market data)
        current_price = await self._get_current_price(position.symbol)
        position.current_price = current_price
        
        # Calculate market value
        position.market_value = position.quantity * current_price
        
        # Calculate unrealized P&L
        if position.avg_entry_price and position.cost_basis:
            if position.side == PositionSide.LONG:
                position.unrealized_pnl = position.market_value - position.cost_basis
            else:  # SHORT
                position.unrealized_pnl = position.cost_basis - position.market_value
    
    async def _create_position_history(
        self,
        session: AsyncSession,
        position: Position,
        old_quantity: Decimal,
        old_avg_price: Optional[Decimal],
        fill: OrderFill
    ):
        """Create position history entry."""
        # Determine change type
        if old_quantity == 0:
            change_type = "open"
        elif position.quantity == 0:
            change_type = "close"
        elif position.quantity > old_quantity:
            change_type = "increase"
        else:
            change_type = "decrease"
        
        history = PositionHistory(
            position_id=position.id,
            quantity_before=old_quantity,
            quantity_after=position.quantity,
            avg_price_before=old_avg_price,
            avg_price_after=position.avg_entry_price,
            change_type=change_type,
            change_quantity=fill.quantity,
            change_price=fill.price,
            order_id=fill.order_id
        )
        
        session.add(history)
    
    async def _update_account_balance(
        self,
        session: AsyncSession,
        account: TradingAccount,
        realized_pnl: Decimal
    ):
        """Update account balance with realized P&L (for paper trading)."""
        if account.account_type == "paper":
            account.current_balance += realized_pnl
            account.buying_power += realized_pnl
            account.equity += realized_pnl
    
    async def _get_current_price(self, symbol: str) -> Decimal:
        """Get current market price for symbol (mock implementation)."""
        # Mock prices for testing
        mock_prices = {
            "AAPL": Decimal("150.00"),
            "GOOGL": Decimal("2500.00"),
            "MSFT": Decimal("300.00"),
            "TSLA": Decimal("200.00"),
            "AMZN": Decimal("3000.00")
        }
        return mock_prices.get(symbol.upper(), Decimal("100.00"))