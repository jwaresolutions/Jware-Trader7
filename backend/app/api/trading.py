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
    # This would be implemented with proper user account lookup
    # For now, return placeholder
    return []


@router.post("/accounts")
async def create_trading_account(
    account_type: TradingMode,
    initial_balance: Decimal = Decimal("100000.00"),
    current_user = Depends(get_current_user)
):
    """
    Create a new trading account (paper or live).
    """
    # Implementation would create new trading account
    # For now, return placeholder
    return {"message": "Account creation not yet implemented"}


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
    # Implementation would query risk_events table
    return []


@router.post("/emergency-stop")
async def emergency_stop_trading(
    account_id: UUID,
    current_user = Depends(get_current_user)
):
    """
    Emergency stop: Cancel all pending orders and close all positions.
    """
    try:
        # Implementation would:
        # 1. Cancel all pending orders
        # 2. Create market orders to close all positions
        # 3. Log emergency stop event
        
        return {"message": "Emergency stop not yet implemented"}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Emergency stop failed: {str(e)}")