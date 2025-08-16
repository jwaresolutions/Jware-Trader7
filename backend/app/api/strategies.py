"""
Strategy API endpoints for strategy management and retrieval.
Supports strategy CRUD operations and backtesting integration.
"""

import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.database import get_db
from ..models.strategy import Strategy

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/strategies", tags=["strategies"])


# Pydantic models for strategy data
class StrategyCondition(BaseModel):
    """Individual strategy condition."""
    id: str
    type: str  # 'indicator', 'price', 'volume', etc.
    indicator: Optional[str] = None
    operator: str  # 'gt', 'lt', 'eq', 'crosses_above', etc.
    value: float
    timeframe: str = "1d"


class StrategyRule(BaseModel):
    """Buy or sell rule with conditions."""
    id: str
    type: str  # 'buy' or 'sell'
    conditions: List[StrategyCondition]
    logic: str = "and"  # 'and' or 'or'


class RiskManagement(BaseModel):
    """Risk management settings."""
    stop_loss_percent: Optional[float] = None
    take_profit_percent: Optional[float] = None
    position_size_percent: float = 10.0
    max_positions: int = 5
    use_trailing_stop: bool = False
    trailing_stop_percent: Optional[float] = None


class StrategyRequest(BaseModel):
    """Request model for creating/updating strategy."""
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    rules: List[StrategyRule] = Field(..., min_items=1)
    risk_management: RiskManagement = Field(default_factory=RiskManagement)
    active: bool = True


class StrategyResponse(BaseModel):
    """Response model for strategy data."""
    id: str
    name: str
    description: Optional[str]
    rules: List[StrategyRule]
    risk_management: RiskManagement
    active: bool
    created_at: datetime
    updated_at: datetime
    user_id: Optional[str] = None
    
    # Performance metrics (if available)
    backtest_count: int = 0
    avg_return: Optional[float] = None
    max_drawdown: Optional[float] = None
    sharpe_ratio: Optional[float] = None


@router.post("", response_model=StrategyResponse)
async def create_strategy(
    strategy_request: StrategyRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Create a new trading strategy.
    
    Creates a new strategy with buy/sell rules and risk management settings.
    """
    try:
        # Create new strategy
        strategy = Strategy(
            name=strategy_request.name,
            description=strategy_request.description,
            config={
                "rules": [rule.dict() for rule in strategy_request.rules],
                "risk_management": strategy_request.risk_management.dict()
            },
            is_active=strategy_request.active,
            user_id=None  # Single user mode
        )
        
        db.add(strategy)
        await db.commit()
        await db.refresh(strategy)
        
        # Convert to response model
        return StrategyResponse(
            id=str(strategy.id),
            name=strategy.name,
            description=strategy.description,
            rules=strategy.config["rules"],
            risk_management=strategy.config["risk_management"],
            active=strategy.is_active,
            created_at=strategy.created_at,
            updated_at=strategy.updated_at,
            user_id=None,
            backtest_count=len(strategy.backtest_results),
            avg_return=None,
            max_drawdown=None,
            sharpe_ratio=None
        )
        
    except Exception as e:
        logger.error(f"Error creating strategy: {e}")
        raise HTTPException(status_code=500, detail="Failed to create strategy")


@router.get("", response_model=Dict[str, List[StrategyResponse]])
async def get_strategies(
    active_only: bool = Query(False, description="Return only active strategies"),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all strategies for the current user.
    
    Returns a list of all strategies with optional filtering by active status.
    """
    try:
        # Query strategies from database
        query = select(Strategy)
        if active_only:
            query = query.where(Strategy.is_active == True)
            
        query = query.order_by(Strategy.created_at.desc()).limit(limit)
        result = await db.execute(query)
        strategies = result.scalars().all()
        
        # Convert to response models
        strategy_responses = []
        for strategy in strategies:
            strategy_responses.append(StrategyResponse(
                id=str(strategy.id),
                name=strategy.name,
                description=strategy.description,
                rules=strategy.config["rules"],
                risk_management=strategy.config["risk_management"],
                active=strategy.is_active,
                created_at=strategy.created_at,
                updated_at=strategy.updated_at,
                user_id=None,
                backtest_count=len(strategy.backtest_results),
                avg_return=None,
                max_drawdown=None,
                sharpe_ratio=None
            ))
            
        return {
            "strategies": strategy_responses
        }
        
    except Exception as e:
        logger.error(f"Error getting strategies: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve strategies")


@router.get("/{strategy_id}", response_model=StrategyResponse)
async def get_strategy(
    strategy_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Get a specific strategy by ID.
    
    Returns detailed strategy information including rules and risk management.
    """
    try:
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await db.execute(query)
        strategy = result.scalar_one_or_none()
        if not strategy:
            raise HTTPException(status_code=404, detail="Strategy not found")
            
        return StrategyResponse(
            id=str(strategy.id),
            name=strategy.name,
            description=strategy.description,
            rules=strategy.config["rules"],
            risk_management=strategy.config["risk_management"],
            active=strategy.is_active,
            created_at=strategy.created_at,
            updated_at=strategy.updated_at,
            user_id=None,
            backtest_count=len(strategy.backtest_results),
            avg_return=None,
            max_drawdown=None,
            sharpe_ratio=None
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve strategy")


@router.put("/{strategy_id}", response_model=StrategyResponse)
async def update_strategy(
    strategy_id: str,
    strategy_request: StrategyRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Update an existing strategy.
    
    Updates strategy rules, risk management, and other settings.
    """
    try:
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await db.execute(query)
        strategy = result.scalar_one_or_none()
        if not strategy:
            raise HTTPException(status_code=404, detail="Strategy not found")
            
        # Update strategy
        strategy.name = strategy_request.name
        strategy.description = strategy_request.description
        strategy.config = {
            "rules": [rule.dict() for rule in strategy_request.rules],
            "risk_management": strategy_request.risk_management.dict()
        }
        strategy.is_active = strategy_request.active
        
        await db.commit()
        await db.refresh(strategy)
        
        return StrategyResponse(
            id=str(strategy.id),
            name=strategy.name,
            description=strategy.description,
            rules=strategy.config["rules"],
            risk_management=strategy.config["risk_management"],
            active=strategy.is_active,
            created_at=strategy.created_at,
            updated_at=strategy.updated_at,
            user_id=None,
            backtest_count=len(strategy.backtest_results),
            avg_return=None,
            max_drawdown=None,
            sharpe_ratio=None
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to update strategy")


@router.delete("/{strategy_id}")
async def delete_strategy(
    strategy_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Delete a strategy.
    
    Permanently removes a strategy from the system.
    """
    try:
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await db.execute(query)
        strategy = result.scalar_one_or_none()
        if not strategy:
            raise HTTPException(status_code=404, detail="Strategy not found")
            
        await db.delete(strategy)
        await db.commit()
        
        return {"message": "Strategy deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete strategy")


@router.post("/{strategy_id}/activate")
async def activate_strategy(
    strategy_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Activate a strategy.
    
    Sets the strategy as active for use in backtesting and live trading.
    """
    try:
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await db.execute(query)
        strategy = result.scalar_one_or_none()
        if not strategy:
            raise HTTPException(status_code=404, detail="Strategy not found")
            
        strategy.is_active = True
        await db.commit()
        
        return {"message": "Strategy activated successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error activating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to activate strategy")


@router.post("/{strategy_id}/deactivate")
async def deactivate_strategy(
    strategy_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Deactivate a strategy.
    
    Sets the strategy as inactive, preventing its use in new backtests or live trading.
    """
    try:
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await db.execute(query)
        strategy = result.scalar_one_or_none()
        if not strategy:
            raise HTTPException(status_code=404, detail="Strategy not found")
            
        strategy.is_active = False
        await db.commit()
        
        return {"message": "Strategy deactivated successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deactivating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to deactivate strategy")


@router.get("/{strategy_id}/validate")
async def validate_strategy(
    strategy_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Validate a strategy's configuration.
    
    Checks if the strategy has valid rules and can be used for backtesting.
    """
    try:
        query = select(Strategy).where(Strategy.id == strategy_id)
        result = await db.execute(query)
        strategy = result.scalar_one_or_none()
        if not strategy:
            raise HTTPException(status_code=404, detail="Strategy not found")
            
        # Validate strategy rules
        rules = strategy.config.get("rules", [])
        validation_errors = []
        
        if not rules:
            validation_errors.append("Strategy must have at least one rule")
        
        buy_rules = [r for r in rules if r.get("type") == "buy"]
        sell_rules = [r for r in rules if r.get("type") == "sell"]
        
        if not buy_rules:
            validation_errors.append("Strategy must have at least one buy rule")
        
        if not sell_rules:
            validation_errors.append("Strategy must have at least one sell rule")
        
        # Validate individual rules
        for i, rule in enumerate(rules):
            conditions = rule.get("conditions", [])
            if not conditions:
                validation_errors.append(f"Rule {i+1} must have at least one condition")
        
        # Validate risk management
        risk_mgmt = strategy.config.get("risk_management", {})
        position_size = risk_mgmt.get("position_size_percent", 0)
        if position_size <= 0 or position_size > 100:
            validation_errors.append("Position size must be between 0 and 100 percent")
        
        is_valid = len(validation_errors) == 0
        
        return {
            "strategy_id": strategy_id,
            "valid": is_valid,
            "errors": validation_errors,
            "warnings": [],
            "summary": {
                "total_rules": len(rules),
                "buy_rules": len(buy_rules),
                "sell_rules": len(sell_rules),
                "has_risk_management": bool(risk_mgmt)
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error validating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to validate strategy")


# End of file