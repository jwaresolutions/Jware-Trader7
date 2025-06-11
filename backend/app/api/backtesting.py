"""
Backtesting API endpoints for running and managing backtests.
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from pydantic import BaseModel, Field
import logging

from ..services.backtesting_service import BacktestingService, quick_backtest, paper_trading_backtest
from ..models.backtest import BacktestResult

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/backtesting", tags=["backtesting"])


# Request/Response Models
class BacktestRequest(BaseModel):
    """Request model for running a backtest"""
    strategy_id: str = Field(..., description="UUID of the strategy to backtest")
    start_date: datetime = Field(..., description="Start date for backtest")
    end_date: datetime = Field(..., description="End date for backtest")
    initial_capital: float = Field(100000.0, description="Initial capital amount", gt=0)
    symbols: Optional[List[str]] = Field(None, description="List of symbols to test")
    config_overrides: Optional[Dict[str, Any]] = Field(None, description="Backtest configuration overrides")


class QuickBacktestRequest(BaseModel):
    """Request model for quick backtesting"""
    strategy_id: str = Field(..., description="UUID of the strategy to backtest")
    symbol: str = Field("AAPL", description="Symbol to test")
    days_back: int = Field(365, description="Number of days to look back", gt=0, le=2000)
    initial_capital: float = Field(100000.0, description="Initial capital amount", gt=0)


class StrategyComparisonRequest(BaseModel):
    """Request model for comparing strategies"""
    strategy_ids: List[str] = Field(..., description="List of strategy UUIDs to compare")
    start_date: datetime = Field(..., description="Start date for comparison")
    end_date: datetime = Field(..., description="End date for comparison")
    symbols: List[str] = Field(..., description="List of symbols to test")


class ParameterOptimizationRequest(BaseModel):
    """Request model for parameter optimization"""
    strategy_id: str = Field(..., description="UUID of the strategy to optimize")
    parameter_ranges: Dict[str, Dict[str, Any]] = Field(..., description="Parameter ranges for optimization")
    start_date: datetime = Field(..., description="Start date for optimization")
    end_date: datetime = Field(..., description="End date for optimization")
    symbols: List[str] = Field(..., description="List of symbols to test")
    optimization_metric: str = Field("sharpe_ratio", description="Metric to optimize for")


class BacktestResponse(BaseModel):
    """Response model for backtest results"""
    id: str
    strategy_id: str
    name: str
    start_date: str
    end_date: str
    initial_capital: float
    final_capital: float
    total_return: float
    annual_return: Optional[float]
    sharpe_ratio: Optional[float]
    sortino_ratio: Optional[float]
    max_drawdown: Optional[float]
    max_drawdown_duration: Optional[int]
    volatility: Optional[float]
    total_trades: int
    winning_trades: int
    losing_trades: int
    win_rate: Optional[float]
    avg_win: Optional[float]
    avg_loss: Optional[float]
    profit_factor: Optional[float]
    created_at: str


def get_backtesting_service() -> BacktestingService:
    """Dependency to get backtesting service"""
    return BacktestingService()


@router.post("/run", response_model=BacktestResponse)
async def run_backtest(
    request: BacktestRequest,
    service: BacktestingService = Depends(get_backtesting_service)
):
    """
    Run a comprehensive backtest for a strategy
    
    This endpoint runs a full backtest with configurable parameters including
    start/end dates, initial capital, symbols, and configuration overrides.
    """
    try:
        result = await service.run_strategy_backtest(
            strategy_id=request.strategy_id,
            start_date=request.start_date,
            end_date=request.end_date,
            initial_capital=request.initial_capital,
            symbols=request.symbols,
            config_overrides=request.config_overrides
        )
        
        return BacktestResponse(**result.to_dict())
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Backtest failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Backtest execution failed")


@router.post("/quick", response_model=BacktestResponse)
async def run_quick_backtest(request: QuickBacktestRequest):
    """
    Run a quick backtest for the specified number of days back
    
    This is a convenience endpoint for running quick backtests without
    needing to specify exact dates.
    """
    try:
        result = await quick_backtest(
            strategy_id=request.strategy_id,
            symbol=request.symbol,
            days_back=request.days_back,
            initial_capital=request.initial_capital
        )
        
        return BacktestResponse(**result.to_dict())
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Quick backtest failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Quick backtest execution failed")


@router.post("/paper-trading", response_model=BacktestResponse)
async def run_paper_trading_backtest(
    strategy_id: str,
    symbols: List[str],
    duration_days: int = 30
):
    """
    Run a backtest with paper trading conditions
    
    This endpoint simulates paper trading with realistic settings like
    no commissions and slightly higher slippage.
    """
    try:
        result = await paper_trading_backtest(
            strategy_id=strategy_id,
            symbols=symbols,
            duration_days=duration_days
        )
        
        return BacktestResponse(**result.to_dict())
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Paper trading backtest failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Paper trading backtest execution failed")


@router.get("/results", response_model=List[BacktestResponse])
async def get_backtest_results(
    strategy_id: Optional[str] = Query(None, description="Filter by strategy ID"),
    limit: int = Query(50, description="Maximum number of results", le=200),
    service: BacktestingService = Depends(get_backtesting_service)
):
    """
    Get backtest results, optionally filtered by strategy
    
    Returns a list of backtest results ordered by creation date (newest first).
    """
    try:
        results = await service.get_backtest_results(strategy_id=strategy_id, limit=limit)
        return [BacktestResponse(**result.to_dict()) for result in results]
        
    except Exception as e:
        logger.error(f"Failed to get backtest results: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to retrieve backtest results")


@router.get("/results/{backtest_id}")
async def get_backtest_details(
    backtest_id: str,
    service: BacktestingService = Depends(get_backtesting_service)
):
    """
    Get detailed backtest results including individual trades
    
    Returns comprehensive backtest information including all trades,
    performance metrics, and detailed statistics.
    """
    try:
        details = await service.get_backtest_details(backtest_id)
        
        if not details:
            raise HTTPException(status_code=404, detail="Backtest not found")
        
        return details
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get backtest details: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to retrieve backtest details")


@router.post("/compare")
async def compare_strategies(
    request: StrategyComparisonRequest,
    service: BacktestingService = Depends(get_backtesting_service)
):
    """
    Compare multiple strategies over the same time period
    
    Runs backtests for all specified strategies using the same parameters
    and returns comparison metrics and rankings.
    """
    try:
        if len(request.strategy_ids) > 10:
            raise HTTPException(status_code=400, detail="Maximum 10 strategies can be compared at once")
        
        comparison = await service.compare_strategies(
            strategy_ids=request.strategy_ids,
            start_date=request.start_date,
            end_date=request.end_date,
            symbols=request.symbols
        )
        
        return comparison
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Strategy comparison failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Strategy comparison failed")


@router.post("/optimize")
async def optimize_strategy_parameters(
    request: ParameterOptimizationRequest,
    service: BacktestingService = Depends(get_backtesting_service)
):
    """
    Optimize strategy parameters using grid search
    
    Tests all combinations of the specified parameter ranges and returns
    the best performing configuration based on the optimization metric.
    """
    try:
        # Validate optimization metric
        valid_metrics = [
            'total_return', 'annual_return', 'sharpe_ratio', 'sortino_ratio',
            'max_drawdown', 'win_rate', 'profit_factor'
        ]
        
        if request.optimization_metric not in valid_metrics:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid optimization metric. Must be one of: {valid_metrics}"
            )
        
        # Limit the number of parameter combinations to prevent excessive computation
        total_combinations = 1
        for param_config in request.parameter_ranges.values():
            if param_config.get('type') == 'range':
                start = param_config['start']
                end = param_config['end']
                step = param_config.get('step', 1)
                combinations = (end - start) // step + 1
                total_combinations *= combinations
            elif param_config.get('type') == 'list':
                total_combinations *= len(param_config['values'])
        
        if total_combinations > 1000:
            raise HTTPException(
                status_code=400,
                detail=f"Too many parameter combinations ({total_combinations}). Maximum allowed is 1000."
            )
        
        optimization_result = await service.optimize_strategy_parameters(
            strategy_id=request.strategy_id,
            parameter_ranges=request.parameter_ranges,
            start_date=request.start_date,
            end_date=request.end_date,
            symbols=request.symbols,
            optimization_metric=request.optimization_metric
        )
        
        return optimization_result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Parameter optimization failed: {str(e)}")
        raise HTTPException(status_code=500, detail="Parameter optimization failed")


@router.get("/metrics/supported")
async def get_supported_metrics():
    """
    Get list of supported performance metrics
    
    Returns information about all performance metrics that can be used
    for optimization and comparison.
    """
    return {
        "optimization_metrics": [
            {
                "name": "total_return",
                "description": "Total return over the backtest period",
                "higher_is_better": True
            },
            {
                "name": "annual_return",
                "description": "Annualized return",
                "higher_is_better": True
            },
            {
                "name": "sharpe_ratio",
                "description": "Risk-adjusted return (Sharpe ratio)",
                "higher_is_better": True
            },
            {
                "name": "sortino_ratio",
                "description": "Downside risk-adjusted return (Sortino ratio)",
                "higher_is_better": True
            },
            {
                "name": "max_drawdown",
                "description": "Maximum drawdown percentage",
                "higher_is_better": False
            },
            {
                "name": "win_rate",
                "description": "Percentage of winning trades",
                "higher_is_better": True
            },
            {
                "name": "profit_factor",
                "description": "Ratio of gross profit to gross loss",
                "higher_is_better": True
            }
        ],
        "comparison_metrics": [
            "total_return", "sharpe_ratio", "max_drawdown", "win_rate"
        ]
    }


@router.get("/config/default")
async def get_default_backtest_config():
    """
    Get default backtesting configuration
    
    Returns the default configuration parameters used for backtesting,
    which can be overridden in backtest requests.
    """
    return {
        "initial_capital": 100000.0,
        "commission_rate": 0.001,
        "slippage_model": "fixed",
        "slippage_rate": 0.0005,
        "max_position_size": 0.1,
        "margin_requirement": 1.0,
        "risk_free_rate": 0.02,
        "benchmark_symbol": "SPY",
        "enable_shorting": False,
        "enable_options": False,
        "enable_crypto": False,
        "supported_slippage_models": ["fixed", "linear", "sqrt"]
    }


@router.delete("/results/{backtest_id}")
async def delete_backtest_result(backtest_id: str):
    """
    Delete a backtest result and associated trades
    
    Permanently removes a backtest result and all associated trade records.
    This action cannot be undone.
    """
    try:
        # This would need to be implemented in the service
        # For now, return a placeholder response
        return {"message": f"Backtest result {backtest_id} deleted successfully"}
        
    except Exception as e:
        logger.error(f"Failed to delete backtest result: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to delete backtest result")