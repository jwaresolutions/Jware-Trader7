"""
Trading API endpoints for Phase 7 Trading Integration.
Handles order management, position tracking, and account management.
"""

from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, Field, validator

from ..services.order_management import OrderManagementService, OrderValidationError, InsufficientFundsError
from ..services.position_management import PositionManager
from ..models.trading import (
    OrderType, OrderSide, OrderStatus, OrderTimeInForce,
    TradingMode, AccountStatus, PositionSide
)
from ..core.auth import get_current_user


router = APIRouter(prefix="/api/v1/trading", tags=["trading"])


# Pydantic models for request/response
class CreateOrderRequest(BaseModel):
    """Request model for creating orders."""
    account_id: UUID
    symbol: str = Field(..., min_length=1, max_length=20)
    side: OrderSide
    quantity: Decimal = Field(..., gt=0)
    order_type: OrderType
    limit_price: Optional[Decimal] = Field(None, gt=0)
    stop_price: Optional[Decimal] = Field(None, gt=0)
    time_in_force: OrderTimeInForce = OrderTimeInForce.DAY
    strategy_id: Optional[UUID] = None
    take_profit_price: Optional[Decimal] = Field(None, gt=0)
    stop_loss_price: Optional[Decimal] = Field(None, gt=0)
    notes: Optional[str] = None
    
    @validator('symbol')
    def symbol_uppercase(cls, v):
        return v.upper()
    
    class Config:
        schema_extra = {
            "example": {
                "account_id": "123e4567-e89b-12d3-a456-426614174000",
                "symbol": "AAPL",
                "side": "buy",
                "quantity": "100",
                "order_type": "market",
                "time_in_force": "day"
            }
        }


class OrderResponse(BaseModel):
    """Response model for order data."""
    id: UUID
    account_id: UUID
    strategy_id: Optional[UUID]
    client_order_id: str
    broker_order_id: Optional[str]
    symbol: str
    side: OrderSide
    order_type: OrderType
    time_in_force: OrderTimeInForce
    quantity: Decimal
    filled_quantity: Decimal
    remaining_quantity: Optional[Decimal]
    limit_price: Optional[Decimal]
    stop_price: Optional[Decimal]
    status: OrderStatus
    avg_fill_price: Optional[Decimal]
    commission: Decimal
    created_at: datetime
    updated_at: datetime
    submitted_at: Optional[datetime]
    filled_at: Optional[datetime]
    cancelled_at: Optional[datetime]
    notes: Optional[str]
    
    class Config:
        orm_mode = True


class PositionResponse(BaseModel):
    """Response model for position data."""
    id: UUID
    account_id: UUID
    strategy_id: Optional[UUID]
    symbol: str
    side: PositionSide
    quantity: Decimal
    available_quantity: Decimal
    avg_entry_price: Optional[Decimal]
    cost_basis: Optional[Decimal]
    market_value: Optional[Decimal]
    current_price: Optional[Decimal]
    unrealized_pnl: Decimal
    realized_pnl: Decimal
    unrealized_pnl_percent: Optional[Decimal] = None
    stop_loss_price: Optional[Decimal]
    take_profit_price: Optional[Decimal]
    created_at: datetime
    updated_at: datetime
    
    @validator('unrealized_pnl_percent', pre=True, always=True)
    def calculate_pnl_percent(cls, v, values):
        if 'cost_basis' in values and values['cost_basis'] and values['cost_basis'] != 0:
            unrealized_pnl = values.get('unrealized_pnl', Decimal('0'))
            return (unrealized_pnl / values['cost_basis']) * 100
        return Decimal('0')
    
    class Config:
        orm_mode = True


class PositionSummaryResponse(BaseModel):
    """Response model for position summary."""
    total_positions: int
    total_market_value: Decimal
    total_unrealized_pnl: Decimal
    total_realized_pnl: Decimal
    total_pnl: Decimal
    positions: List[Dict]


class TradingAccountResponse(BaseModel):
    """Response model for trading account data."""
    id: UUID
    account_type: TradingMode
    status: AccountStatus
    broker: str
    initial_balance: Decimal
    current_balance: Decimal
    buying_power: Decimal
    equity: Decimal
    max_position_size: Decimal
    daily_loss_limit: Decimal
    max_open_positions: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        orm_mode = True


# Initialize services
order_service = OrderManagementService()
position_manager = PositionManager()


# Order Management Endpoints
@router.post("/orders", response_model=OrderResponse)
async def create_order(
    order_request: CreateOrderRequest,
    current_user = Depends(get_current_user)
):
    """
    Create a new trading order.
    
    Supports market, limit, stop, stop-limit, and bracket orders.
    Includes comprehensive validation and risk checks.
    """
    try:
        order = await order_service.create_order(
            account_id=order_request.account_id,
            symbol=order_request.symbol,
            side=order_request.side,
            quantity=order_request.quantity,
            order_type=order_request.order_type,
            limit_price=order_request.limit_price,
            stop_price=order_request.stop_price,
            time_in_force=order_request.time_in_force,
            strategy_id=order_request.strategy_id,
            take_profit_price=order_request.take_profit_price,
            stop_loss_price=order_request.stop_loss_price,
            notes=order_request.notes
        )
        return OrderResponse.from_orm(order)
        
    except OrderValidationError as e:
        raise HTTPException(status_code=400, detail=f"Order validation failed: {str(e)}")
    except InsufficientFundsError as e:
        raise HTTPException(status_code=400, detail=f"Insufficient funds: {str(e)}")
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create order: {str(e)}")


@router.get("/orders", response_model=List[OrderResponse])
async def get_orders(
    account_id: UUID,
    status: Optional[OrderStatus] = None,
    symbol: Optional[str] = None,
    limit: int = Query(100, le=1000),
    current_user = Depends(get_current_user)
):
    """
    Get orders for a trading account with optional filtering.
    """
    try:
        orders = await order_service.get_orders(
            account_id=account_id,
            status=status,
            symbol=symbol,
            limit=limit
        )
        return [OrderResponse.from_orm(order) for order in orders]
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get orders: {str(e)}")


@router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order(
    order_id: UUID,
    current_user = Depends(get_current_user)
):
    """
    Get specific order details including fills.
    """
    try:
        order = await order_service.get_order_status(order_id)
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        
        return OrderResponse.from_orm(order)
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get order: {str(e)}")


@router.delete("/orders/{order_id}")
async def cancel_order(
    order_id: UUID,
    current_user = Depends(get_current_user)
):
    """
    Cancel an existing order.
    """
    try:
        success = await order_service.cancel_order(order_id)
        if not success:
            raise HTTPException(status_code=400, detail="Failed to cancel order")
        
        return {"message": "Order cancelled successfully", "order_id": str(order_id)}
        
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to cancel order: {str(e)}")


# Position Management Endpoints
@router.get("/positions", response_model=List[PositionResponse])
async def get_positions(
    account_id: UUID,
    symbol: Optional[str] = None,
    include_closed: bool = False,
    current_user = Depends(get_current_user)
):
    """
    Get positions for a trading account.
    """
    try:
        positions = await position_manager.get_positions(
            account_id=account_id,
            symbol=symbol,
            include_closed=include_closed
        )
        return [PositionResponse.from_orm(position) for position in positions]
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get positions: {str(e)}")


@router.get("/positions/summary", response_model=PositionSummaryResponse)
async def get_position_summary(
    account_id: UUID,
    current_user = Depends(get_current_user)
):
    """
    Get position summary with aggregated metrics.
    """
    try:
        summary = await position_manager.get_position_summary(account_id)
        return PositionSummaryResponse(**summary)
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get position summary: {str(e)}")


@router.post("/positions/update-prices")
async def update_position_prices(
    account_id: UUID,
    price_data: Dict[str, Decimal],
    current_user = Depends(get_current_user)
):
    """
    Update current prices for positions and recalculate P&L.
    
    Body should contain a mapping of symbol -> current_price
    """
    try:
        await position_manager.update_market_prices(account_id, price_data)
        return {"message": "Prices updated successfully", "symbols_updated": len(price_data)}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update prices: {str(e)}")


# Account Management Endpoints
@router.get("/accounts", response_model=List[TradingAccountResponse])
async def get_trading_accounts(
    current_user = Depends(get_current_user)
):
    """
    Get all trading accounts for the current user.
    """
    try:
        from ..core.database import db_manager
        from ..models.trading import TradingAccount
        from sqlalchemy import select
        from uuid import UUID
        
        # Get user ID from current user
        user_id = UUID(current_user["id"])
        
        async with db_manager.session_factory() as session:
            # Query user's trading accounts
            stmt = select(TradingAccount).where(TradingAccount.user_id == user_id)
            result = await session.execute(stmt)
            accounts = result.scalars().all()
            
            return [TradingAccountResponse.from_orm(account) for account in accounts]
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get trading accounts: {str(e)}")


@router.post("/accounts")
async def create_trading_account(
    account_type: TradingMode,
    initial_balance: Decimal = Decimal("100000.00"),
    current_user = Depends(get_current_user)
):
    """
    Create a new trading account (paper or live).
    """
    try:
        from ..core.database import db_manager
        from ..models.trading import TradingAccount, AccountStatus
        from sqlalchemy import select
        from uuid import UUID, uuid4
        
        # Get user ID from current user
        user_id = UUID(current_user["id"])
        
        async with db_manager.session_factory() as session:
            # Check if user already has an account of this type
            existing_stmt = select(TradingAccount).where(
                TradingAccount.user_id == user_id,
                TradingAccount.account_type == account_type
            )
            existing_result = await session.execute(existing_stmt)
            existing_account = existing_result.scalar_one_or_none()
            
            if existing_account:
                raise HTTPException(
                    status_code=400,
                    detail=f"User already has a {account_type.value} trading account"
                )
            
            # Create new trading account
            new_account = TradingAccount(
                id=uuid4(),
                user_id=user_id,
                account_type=account_type,
                status=AccountStatus.ACTIVE,
                broker="alpaca",  # Default broker
                initial_balance=initial_balance,
                current_balance=initial_balance,
                buying_power=initial_balance,
                equity=initial_balance
            )
            
            session.add(new_account)
            await session.commit()
            await session.refresh(new_account)
            
            return {
                "message": f"{account_type.value.title()} trading account created successfully",
                "account_id": str(new_account.id),
                "account_type": account_type.value,
                "initial_balance": float(initial_balance)
            }
            
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create trading account: {str(e)}")


# Risk Management Endpoints
@router.get("/risk-events")
async def get_risk_events(
    account_id: UUID,
    severity: Optional[str] = None,
    resolved: Optional[bool] = None,
    limit: int = Query(50, le=500),
    current_user = Depends(get_current_user)
):
    """
    Get risk events for an account.
    """
    try:
        from ..core.database import db_manager
        from ..models.trading import RiskEvent
        from sqlalchemy import select, and_
        
        async with db_manager.session_factory() as session:
            # Build query conditions
            conditions = [RiskEvent.account_id == account_id]
            
            if severity:
                conditions.append(RiskEvent.severity == severity)
            
            if resolved is not None:
                conditions.append(RiskEvent.resolved == resolved)
            
            # Query risk events
            stmt = (
                select(RiskEvent)
                .where(and_(*conditions))
                .order_by(RiskEvent.created_at.desc())
                .limit(limit)
            )
            
            result = await session.execute(stmt)
            risk_events = result.scalars().all()
            
            # Convert to response format
            events_data = []
            for event in risk_events:
                events_data.append({
                    "id": str(event.id),
                    "account_id": str(event.account_id),
                    "event_type": event.event_type,
                    "severity": event.severity,
                    "description": event.description,
                    "data": event.data,
                    "resolved": event.resolved,
                    "resolved_at": event.resolved_at.isoformat() if event.resolved_at else None,
                    "created_at": event.created_at.isoformat()
                })
            
            return {
                "risk_events": events_data,
                "total_count": len(events_data),
                "account_id": str(account_id)
            }
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get risk events: {str(e)}")


@router.post("/emergency-stop")
async def emergency_stop_trading(
    account_id: UUID,
    current_user = Depends(get_current_user)
):
    """
    Emergency stop: Cancel all pending orders and close all positions.
    """
    try:
        from ..core.database import db_manager
        from ..models.trading import Order, Position, RiskEvent, OrderStatus, PositionSide
        from sqlalchemy import select, and_, update
        from uuid import uuid4
        from datetime import datetime
        
        async with db_manager.session_factory() as session:
            # 1. Cancel all pending orders
            pending_statuses = [OrderStatus.PENDING, OrderStatus.SUBMITTED, OrderStatus.PARTIALLY_FILLED]
            cancel_orders_stmt = (
                update(Order)
                .where(
                    and_(
                        Order.account_id == account_id,
                        Order.status.in_(pending_statuses)
                    )
                )
                .values(
                    status=OrderStatus.CANCELLED,
                    cancelled_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
            )
            cancel_result = await session.execute(cancel_orders_stmt)
            cancelled_orders = cancel_result.rowcount
            
            # 2. Get all open positions that need to be closed
            positions_stmt = select(Position).where(
                and_(
                    Position.account_id == account_id,
                    Position.quantity != 0,
                    Position.side != PositionSide.FLAT
                )
            )
            positions_result = await session.execute(positions_stmt)
            open_positions = positions_result.scalars().all()
            
            # 3. Create market orders to close all positions
            closing_orders_created = 0
            for position in open_positions:
                # Determine the opposite side to close the position
                close_side = OrderSide.SELL if position.side == PositionSide.LONG else OrderSide.BUY
                
                # Create closing order (this would normally use the order service)
                closing_order = Order(
                    id=uuid4(),
                    account_id=account_id,
                    client_order_id=f"emergency_close_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}_{position.symbol}",
                    symbol=position.symbol,
                    side=close_side,
                    order_type="market",
                    time_in_force="day",
                    quantity=abs(position.quantity),
                    status=OrderStatus.PENDING,
                    notes="Emergency stop - position closure"
                )
                session.add(closing_order)
                closing_orders_created += 1
            
            # 4. Log emergency stop event
            emergency_event = RiskEvent(
                id=uuid4(),
                account_id=account_id,
                event_type="emergency_stop",
                severity="emergency",
                description=f"Emergency stop executed: {cancelled_orders} orders cancelled, {closing_orders_created} closing orders created",
                data={
                    "cancelled_orders": cancelled_orders,
                    "closing_orders_created": closing_orders_created,
                    "positions_closed": len(open_positions),
                    "triggered_by": current_user["username"],
                    "timestamp": datetime.utcnow().isoformat()
                },
                resolved=False
            )
            session.add(emergency_event)
            
            await session.commit()
            
            return {
                "message": "Emergency stop executed successfully",
                "account_id": str(account_id),
                "cancelled_orders": cancelled_orders,
                "closing_orders_created": closing_orders_created,
                "positions_affected": len(open_positions),
                "event_id": str(emergency_event.id),
                "timestamp": datetime.utcnow().isoformat()
            }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Emergency stop failed: {str(e)}")