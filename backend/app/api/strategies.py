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

from ..core.auth import get_current_user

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


# In-memory storage for strategies (in production, use database)
strategies_storage: Dict[str, Dict] = {}


@router.post("", response_model=StrategyResponse)
async def create_strategy(
    strategy_request: StrategyRequest,
    current_user = Depends(get_current_user)
):
    """
    Create a new trading strategy.
    
    Creates a new strategy with buy/sell rules and risk management settings.
    """
    try:
        strategy_id = str(uuid4())
        now = datetime.now(timezone.utc)
        
        strategy_data = {
            "id": strategy_id,
            "name": strategy_request.name,
            "description": strategy_request.description,
            "rules": [rule.dict() for rule in strategy_request.rules],
            "risk_management": strategy_request.risk_management.dict(),
            "active": strategy_request.active,
            "created_at": now,
            "updated_at": now,
            "user_id": str(current_user.get("id", "anonymous")),
            "backtest_count": 0,
            "avg_return": None,
            "max_drawdown": None,
            "sharpe_ratio": None
        }
        
        strategies_storage[strategy_id] = strategy_data
        
        return StrategyResponse(**strategy_data)
        
    except Exception as e:
        logger.error(f"Error creating strategy: {e}")
        raise HTTPException(status_code=500, detail="Failed to create strategy")


@router.get("", response_model=Dict[str, List[StrategyResponse]])
async def get_strategies(
    active_only: bool = Query(False, description="Return only active strategies"),
    limit: int = Query(50, ge=1, le=100),
    current_user = Depends(get_current_user)
):
    """
    Get all strategies for the current user.
    
    Returns a list of all strategies with optional filtering by active status.
    """
    try:
        user_id = str(current_user.get("id", "anonymous"))
        
        # Filter strategies by user and active status
        filtered_strategies = []
        for strategy_data in strategies_storage.values():
            if strategy_data.get("user_id") == user_id:
                if not active_only or strategy_data.get("active", True):
                    filtered_strategies.append(StrategyResponse(**strategy_data))
        
        # Sort by created_at descending
        filtered_strategies.sort(key=lambda s: s.created_at, reverse=True)
        
        return {
            "strategies": filtered_strategies[:limit]
        }
        
    except Exception as e:
        logger.error(f"Error getting strategies: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve strategies")


@router.get("/{strategy_id}", response_model=StrategyResponse)
async def get_strategy(
    strategy_id: str,
    current_user = Depends(get_current_user)
):
    """
    Get a specific strategy by ID.
    
    Returns detailed strategy information including rules and risk management.
    """
    try:
        if strategy_id not in strategies_storage:
            raise HTTPException(status_code=404, detail="Strategy not found")
        
        strategy_data = strategies_storage[strategy_id]
        user_id = str(current_user.get("id", "anonymous"))
        
        # Check if user owns this strategy
        if strategy_data.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        return StrategyResponse(**strategy_data)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve strategy")


@router.put("/{strategy_id}", response_model=StrategyResponse)
async def update_strategy(
    strategy_id: str,
    strategy_request: StrategyRequest,
    current_user = Depends(get_current_user)
):
    """
    Update an existing strategy.
    
    Updates strategy rules, risk management, and other settings.
    """
    try:
        if strategy_id not in strategies_storage:
            raise HTTPException(status_code=404, detail="Strategy not found")
        
        strategy_data = strategies_storage[strategy_id]
        user_id = str(current_user.get("id", "anonymous"))
        
        # Check if user owns this strategy
        if strategy_data.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Update strategy data
        strategy_data.update({
            "name": strategy_request.name,
            "description": strategy_request.description,
            "rules": [rule.dict() for rule in strategy_request.rules],
            "risk_management": strategy_request.risk_management.dict(),
            "active": strategy_request.active,
            "updated_at": datetime.now(timezone.utc)
        })
        
        strategies_storage[strategy_id] = strategy_data
        
        return StrategyResponse(**strategy_data)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to update strategy")


@router.delete("/{strategy_id}")
async def delete_strategy(
    strategy_id: str,
    current_user = Depends(get_current_user)
):
    """
    Delete a strategy.
    
    Permanently removes a strategy from the system.
    """
    try:
        if strategy_id not in strategies_storage:
            raise HTTPException(status_code=404, detail="Strategy not found")
        
        strategy_data = strategies_storage[strategy_id]
        user_id = str(current_user.get("id", "anonymous"))
        
        # Check if user owns this strategy
        if strategy_data.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        del strategies_storage[strategy_id]
        
        return {"message": "Strategy deleted successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete strategy")


@router.post("/{strategy_id}/activate")
async def activate_strategy(
    strategy_id: str,
    current_user = Depends(get_current_user)
):
    """
    Activate a strategy.
    
    Sets the strategy as active for use in backtesting and live trading.
    """
    try:
        if strategy_id not in strategies_storage:
            raise HTTPException(status_code=404, detail="Strategy not found")
        
        strategy_data = strategies_storage[strategy_id]
        user_id = str(current_user.get("id", "anonymous"))
        
        # Check if user owns this strategy
        if strategy_data.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        strategy_data["active"] = True
        strategy_data["updated_at"] = datetime.now(timezone.utc)
        
        return {"message": "Strategy activated successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error activating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to activate strategy")


@router.post("/{strategy_id}/deactivate")
async def deactivate_strategy(
    strategy_id: str,
    current_user = Depends(get_current_user)
):
    """
    Deactivate a strategy.
    
    Sets the strategy as inactive, preventing its use in new backtests or live trading.
    """
    try:
        if strategy_id not in strategies_storage:
            raise HTTPException(status_code=404, detail="Strategy not found")
        
        strategy_data = strategies_storage[strategy_id]
        user_id = str(current_user.get("id", "anonymous"))
        
        # Check if user owns this strategy
        if strategy_data.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        strategy_data["active"] = False
        strategy_data["updated_at"] = datetime.now(timezone.utc)
        
        return {"message": "Strategy deactivated successfully"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deactivating strategy {strategy_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to deactivate strategy")


@router.get("/{strategy_id}/validate")
async def validate_strategy(
    strategy_id: str,
    current_user = Depends(get_current_user)
):
    """
    Validate a strategy's configuration.
    
    Checks if the strategy has valid rules and can be used for backtesting.
    """
    try:
        if strategy_id not in strategies_storage:
            raise HTTPException(status_code=404, detail="Strategy not found")
        
        strategy_data = strategies_storage[strategy_id]
        user_id = str(current_user.get("id", "anonymous"))
        
        # Check if user owns this strategy
        if strategy_data.get("user_id") != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        
        # Validate strategy rules
        rules = strategy_data.get("rules", [])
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
        risk_mgmt = strategy_data.get("risk_management", {})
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


# Initialize with sample strategies for demonstration
def initialize_sample_strategies():
    """Initialize some sample strategies for demonstration."""
    sample_strategies = [
        {
            "name": "Simple Moving Average Crossover",
            "description": "Buy when 50-day SMA crosses above 200-day SMA, sell when it crosses below",
            "rules": [
                {
                    "id": "buy_rule_1",
                    "type": "buy",
                    "conditions": [
                        {
                            "id": "buy_cond_1",
                            "type": "indicator",
                            "indicator": "sma_50",
                            "operator": "crosses_above",
                            "value": 0,  # Will be compared to sma_200
                            "timeframe": "1d"
                        }
                    ],
                    "logic": "and"
                },
                {
                    "id": "sell_rule_1", 
                    "type": "sell",
                    "conditions": [
                        {
                            "id": "sell_cond_1",
                            "type": "indicator",
                            "indicator": "sma_50",
                            "operator": "crosses_below",
                            "value": 0,  # Will be compared to sma_200
                            "timeframe": "1d"
                        }
                    ],
                    "logic": "and"
                }
            ],
            "risk_management": {
                "stop_loss_percent": 5.0,
                "take_profit_percent": 10.0,
                "position_size_percent": 10.0,
                "max_positions": 5,
                "use_trailing_stop": False
            }
        },
        {
            "name": "RSI Oversold/Overbought",
            "description": "Buy when RSI < 30 (oversold), sell when RSI > 70 (overbought)",
            "rules": [
                {
                    "id": "buy_rule_1",
                    "type": "buy",
                    "conditions": [
                        {
                            "id": "buy_cond_1",
                            "type": "indicator",
                            "indicator": "rsi",
                            "operator": "lt",
                            "value": 30,
                            "timeframe": "1d"
                        }
                    ],
                    "logic": "and"
                },
                {
                    "id": "sell_rule_1",
                    "type": "sell", 
                    "conditions": [
                        {
                            "id": "sell_cond_1",
                            "type": "indicator",
                            "indicator": "rsi",
                            "operator": "gt",
                            "value": 70,
                            "timeframe": "1d"
                        }
                    ],
                    "logic": "and"
                }
            ],
            "risk_management": {
                "stop_loss_percent": 3.0,
                "take_profit_percent": 6.0,
                "position_size_percent": 15.0,
                "max_positions": 3,
                "use_trailing_stop": True,
                "trailing_stop_percent": 2.0
            }
        }
    ]
    
    # Add sample strategies to storage
    for strategy_template in sample_strategies:
        strategy_id = str(uuid4())
        now = datetime.now(timezone.utc)
        
        strategy_data = {
            "id": strategy_id,
            "name": strategy_template["name"],
            "description": strategy_template["description"],
            "rules": strategy_template["rules"],
            "risk_management": strategy_template["risk_management"],
            "active": True,
            "created_at": now,
            "updated_at": now,
            "user_id": "demo_user",  # Demo user for sample strategies
            "backtest_count": 0,
            "avg_return": None,
            "max_drawdown": None,
            "sharpe_ratio": None
        }
        
        strategies_storage[strategy_id] = strategy_data


# Initialize sample strategies when module loads
initialize_sample_strategies()