"""
Simplified Backtesting API endpoints for running backtests.
Demo version with mock results for frontend integration.
"""

from fastapi import APIRouter, HTTPException, Depends, Query
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from pydantic import BaseModel, Field
import logging
import random
from uuid import uuid4

from ..core.auth import get_current_user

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


def generate_mock_backtest_result(
    strategy_id: str,
    symbol: str,
    initial_capital: float,
    start_date: datetime,
    end_date: datetime
) -> BacktestResponse:
    """Generate realistic mock backtest results for demo purposes."""
    
    backtest_id = str(uuid4())
    
    # Generate realistic but random performance metrics
    total_return_pct = random.uniform(-0.3, 0.8)  # -30% to +80%
    final_capital = initial_capital * (1 + total_return_pct)
    
    # Calculate annual return
    days_diff = (end_date - start_date).days
    years = days_diff / 365.25
    annual_return_pct = (final_capital / initial_capital) ** (1/years) - 1 if years > 0 else total_return_pct
    
    # Generate other metrics
    volatility = random.uniform(0.15, 0.45)  # 15% to 45% annual volatility
    sharpe_ratio = annual_return_pct / volatility if volatility > 0 else 0
    max_drawdown_pct = random.uniform(0.05, min(0.5, abs(total_return_pct) + 0.1))
    
    # Trade statistics
    total_trades = random.randint(10, 150)
    win_rate = random.uniform(0.35, 0.65)  # 35% to 65% win rate
    winning_trades = int(total_trades * win_rate)
    losing_trades = total_trades - winning_trades
    
    avg_win_pct = random.uniform(0.02, 0.08)  # 2% to 8% average win
    avg_loss_pct = random.uniform(-0.06, -0.015)  # -6% to -1.5% average loss
    
    profit_factor = abs(avg_win_pct * winning_trades / (avg_loss_pct * losing_trades)) if losing_trades > 0 else 2.0
    
    # Sortino ratio (similar to Sharpe but only considers downside volatility)
    sortino_ratio = sharpe_ratio * random.uniform(1.1, 1.4)
    
    return BacktestResponse(
        id=backtest_id,
        strategy_id=strategy_id,
        name=f"Backtest - {symbol} Strategy",
        start_date=start_date.isoformat(),
        end_date=end_date.isoformat(),
        initial_capital=initial_capital,
        final_capital=final_capital,
        total_return=total_return_pct,
        annual_return=annual_return_pct,
        sharpe_ratio=sharpe_ratio,
        sortino_ratio=sortino_ratio,
        max_drawdown=max_drawdown_pct,
        max_drawdown_duration=random.randint(5, 45),  # days
        volatility=volatility,
        total_trades=total_trades,
        winning_trades=winning_trades,
        losing_trades=losing_trades,
        win_rate=win_rate,
        avg_win=avg_win_pct,
        avg_loss=avg_loss_pct,
        profit_factor=profit_factor,
        created_at=datetime.now().isoformat()
    )


@router.post("/run", response_model=BacktestResponse)
async def run_backtest(
    request: BacktestRequest,
    current_user = Depends(get_current_user)
):
    """
    Run a comprehensive backtest for a strategy
    
    This endpoint runs a full backtest with configurable parameters including
    start/end dates, initial capital, symbols, and configuration overrides.
    """
    try:
        # Validate strategy exists (mock validation)
        if not request.strategy_id:
            raise HTTPException(status_code=400, detail="Strategy ID is required")
        
        # Use first symbol or default
        symbol = request.symbols[0] if request.symbols else "AAPL"
        
        result = generate_mock_backtest_result(
            strategy_id=request.strategy_id,
            symbol=symbol,
            initial_capital=request.initial_capital,
            start_date=request.start_date,
            end_date=request.end_date
        )
        
        logger.info(f"Generated backtest result for strategy {request.strategy_id}")
        return result
        
    except Exception as e:
        logger.error(f"Backtest failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Backtest execution failed: {str(e)}")


@router.post("/quick", response_model=BacktestResponse)
async def run_quick_backtest(
    request: QuickBacktestRequest,
    current_user = Depends(get_current_user)
):
    """
    Run a quick backtest for the specified number of days back
    
    This is a convenience endpoint for running quick backtests without
    needing to specify exact dates.
    """
    try:
        # Validate strategy exists (mock validation)
        if not request.strategy_id:
            raise HTTPException(status_code=400, detail="Strategy ID is required")
        
        # Calculate date range
        end_date = datetime.now()
        start_date = end_date - timedelta(days=request.days_back)
        
        result = generate_mock_backtest_result(
            strategy_id=request.strategy_id,
            symbol=request.symbol,
            initial_capital=request.initial_capital,
            start_date=start_date,
            end_date=end_date
        )
        
        logger.info(f"Generated quick backtest result for strategy {request.strategy_id}")
        return result
        
    except Exception as e:
        logger.error(f"Quick backtest failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Quick backtest execution failed: {str(e)}")


@router.get("/results", response_model=List[BacktestResponse])
async def get_backtest_results(
    strategy_id: Optional[str] = Query(None, description="Filter by strategy ID"),
    limit: int = Query(50, description="Maximum number of results", le=200),
    current_user = Depends(get_current_user)
):
    """
    Get backtest results, optionally filtered by strategy
    
    Returns a list of backtest results ordered by creation date (newest first).
    """
    try:
        # Mock results for demo
        results = []
        
        # Generate some sample historical results
        symbols = ["AAPL", "MSFT", "GOOGL", "TSLA"]
        strategy_names = ["SMA Crossover", "RSI Strategy", "MACD Strategy"]
        
        for i in range(min(limit, 10)):  # Generate up to 10 mock results
            days_back = random.randint(30, 365)
            end_date = datetime.now() - timedelta(days=random.randint(1, 10))
            start_date = end_date - timedelta(days=days_back)
            
            mock_strategy_id = strategy_id or f"strategy_{i+1}"
            symbol = random.choice(symbols)
            
            result = generate_mock_backtest_result(
                strategy_id=mock_strategy_id,
                symbol=symbol,
                initial_capital=100000.0,
                start_date=start_date,
                end_date=end_date
            )
            
            result.name = f"{random.choice(strategy_names)} - {symbol}"
            results.append(result)
        
        return results
        
    except Exception as e:
        logger.error(f"Failed to get backtest results: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to retrieve backtest results")


@router.get("/results/{backtest_id}")
async def get_backtest_details(
    backtest_id: str,
    current_user = Depends(get_current_user)
):
    """
    Get detailed backtest results including individual trades
    
    Returns comprehensive backtest information including all trades,
    performance metrics, and detailed statistics.
    """
    try:
        # Generate mock detailed results
        end_date = datetime.now()
        start_date = end_date - timedelta(days=365)
        
        result = generate_mock_backtest_result(
            strategy_id="mock_strategy",
            symbol="AAPL",
            initial_capital=100000.0,
            start_date=start_date,
            end_date=end_date
        )
        
        # Generate mock trades
        trades = []
        for i in range(result.total_trades):
            trade_date = start_date + timedelta(days=random.randint(0, 365))
            entry_price = random.uniform(140, 180)
            exit_price = entry_price * random.uniform(0.95, 1.08)
            quantity = random.randint(10, 100)
            
            trades.append({
                "id": f"trade_{i+1}",
                "symbol": "AAPL",
                "side": "buy",
                "quantity": quantity,
                "entry_price": entry_price,
                "exit_price": exit_price,
                "entry_time": trade_date.isoformat(),
                "exit_time": (trade_date + timedelta(days=random.randint(1, 10))).isoformat(),
                "pnl": (exit_price - entry_price) * quantity,
                "pnl_percent": ((exit_price - entry_price) / entry_price) * 100
            })
        
        return {
            "backtest": result.dict(),
            "trades": trades,
            "trade_count": len(trades),
            "equity_curve": generate_mock_equity_curve(result.initial_capital, result.final_capital, 100)
        }
        
    except Exception as e:
        logger.error(f"Failed to get backtest details: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to retrieve backtest details")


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


def generate_mock_equity_curve(initial_capital: float, final_capital: float, points: int) -> List[Dict]:
    """Generate a mock equity curve for visualization."""
    equity_curve = []
    current_value = initial_capital
    total_return = (final_capital - initial_capital) / initial_capital
    
    for i in range(points):
        progress = i / (points - 1)
        
        # Add some randomness to make it realistic
        noise = random.uniform(-0.02, 0.02)  # ±2% random variation
        expected_value = initial_capital * (1 + total_return * progress)
        current_value = expected_value * (1 + noise)
        
        # Ensure it ends at the right value
        if i == points - 1:
            current_value = final_capital
        
        equity_curve.append({
            "date": (datetime.now() - timedelta(days=points-i)).isoformat(),
            "equity": current_value,
            "drawdown": random.uniform(0, 0.1) if i > 0 else 0
        })
    
    return equity_curve