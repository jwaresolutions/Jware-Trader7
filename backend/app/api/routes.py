"""
API routes for the trading system.
"""

from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.responses import JSONResponse
from typing import List, Dict, Any
import structlog

from app.core.database import get_db, db_manager
from app.core.auth import get_current_user_id, get_optional_user_id
from app.services.websocket_manager import WebSocketManager
from app.api.auth import router as auth_router
from app.api.backtesting import router as backtesting_router
from app.api.performance_analytics import router as performance_router

logger = structlog.get_logger()

# Create main router
api_router = APIRouter()

# Include authentication routes
api_router.include_router(auth_router)

# Include backtesting routes
api_router.include_router(backtesting_router)

# Include performance analytics routes
api_router.include_router(performance_router)

# WebSocket manager instance
ws_manager = WebSocketManager()


@api_router.get("/")
async def root():
    """Root endpoint."""
    return {"message": "Jware Trader 7 API", "status": "running", "version": "1.0.0"}


@api_router.get("/health")
async def health_check():
    """Health check endpoint."""
    try:
        # Check database connection
        db_healthy = await db_manager.health_check()
        
        return {
            "status": "healthy" if db_healthy else "unhealthy",
            "services": {
                "database": "healthy" if db_healthy else "unhealthy",
                "api": "healthy",
                "authentication": "healthy"
            }
        }
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "unhealthy",
                "error": str(e)
            }
        )


@api_router.get("/market-data/symbols")
async def get_available_symbols(user_id: str = Depends(get_optional_user_id)):
    """Get list of available trading symbols."""
    symbols = [
        "AAPL", "GOOGL", "MSFT", "TSLA", "AMZN", "NVDA", "META",
        "NFLX", "AMD", "INTC", "CRM", "ADBE", "PYPL", "ZOOM", "SQ"
    ]
    
    response = {"symbols": symbols, "count": len(symbols)}
    if user_id:
        response["user_context"] = True
    
    return response


@api_router.get("/market-data/quote/{symbol}")
async def get_symbol_quote(symbol: str, user_id: str = Depends(get_optional_user_id)):
    """Get current quote for a symbol."""
    import random
    from datetime import datetime
    
    # Generate realistic mock data based on symbol
    base_price = 100 + (hash(symbol) % 200)
    current_price = base_price + random.uniform(-10, 10)
    change = random.uniform(-5, 5)
    
    quote = {
        "symbol": symbol.upper(),
        "price": round(current_price, 2),
        "change": round(change, 2),
        "changePercent": round((change / current_price) * 100, 2),
        "volume": random.randint(1000000, 10000000),
        "high": round(current_price + random.uniform(0, 5), 2),
        "low": round(current_price - random.uniform(0, 5), 2),
        "open": round(current_price + random.uniform(-2, 2), 2),
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }
    
    return quote


@api_router.get("/market-data/bars/{symbol}")
async def get_symbol_bars(
    symbol: str,
    timeframe: str = "1h",
    limit: int = 100,
    user_id: str = Depends(get_optional_user_id)
):
    """Get historical bar data for a symbol."""
    import random
    from datetime import datetime, timedelta
    
    # Generate mock OHLCV data
    bars = []
    base_price = 100 + (hash(symbol) % 200)
    current_time = datetime.utcnow()
    
    # Calculate time interval based on timeframe
    intervals = {
        "1m": timedelta(minutes=1),
        "5m": timedelta(minutes=5),
        "15m": timedelta(minutes=15),
        "30m": timedelta(minutes=30),
        "1h": timedelta(hours=1),
        "4h": timedelta(hours=4),
        "1d": timedelta(days=1)
    }
    
    interval = intervals.get(timeframe, timedelta(hours=1))
    
    for i in range(limit):
        timestamp = current_time - (interval * (limit - i))
        
        # Generate realistic OHLCV
        open_price = base_price + random.uniform(-10, 10)
        close_price = open_price + random.uniform(-5, 5)
        high_price = max(open_price, close_price) + random.uniform(0, 3)
        low_price = min(open_price, close_price) - random.uniform(0, 3)
        volume = random.randint(100000, 1000000)
        
        bars.append({
            "timestamp": int(timestamp.timestamp()),
            "open": round(open_price, 2),
            "high": round(high_price, 2),
            "low": round(low_price, 2),
            "close": round(close_price, 2),
            "volume": volume
        })
        
        base_price = close_price  # Use close as next base
    
    return {
        "symbol": symbol.upper(),
        "timeframe": timeframe,
        "bars": bars,
        "count": len(bars)
    }


@api_router.get("/strategies")
async def get_strategies(user_id: str = Depends(get_current_user_id)):
    """Get list of trading strategies (requires authentication)."""
    # TODO: Implement actual strategy fetching from database
    strategies = [
        {
            "id": "1",
            "name": "Moving Average Crossover",
            "description": "Simple moving average crossover strategy",
            "is_active": False,
            "user_id": user_id
        },
        {
            "id": "2", 
            "name": "RSI Oversold/Overbought",
            "description": "RSI-based mean reversion strategy",
            "is_active": False,
            "user_id": user_id
        }
    ]
    return {"strategies": strategies, "user_id": user_id}


@api_router.get("/backtest-results")
async def get_backtest_results(user_id: str = Depends(get_current_user_id)):
    """Get backtest results (requires authentication)."""
    # TODO: Implement actual backtest results fetching from database
    results = [
        {
            "id": "1",
            "strategy_name": "Moving Average Crossover",
            "total_return": 0.15,
            "sharpe_ratio": 1.2,
            "max_drawdown": -0.08,
            "start_date": "2023-01-01",
            "end_date": "2023-12-31",
            "user_id": user_id
        }
    ]
    return {"results": results, "user_id": user_id}


@api_router.post("/strategies/{strategy_id}/start")
async def start_strategy(strategy_id: str, user_id: str = Depends(get_current_user_id)):
    """Start a trading strategy (requires authentication)."""
    # TODO: Implement actual strategy starting logic
    return {
        "message": f"Strategy {strategy_id} started by user {user_id}", 
        "status": "active",
        "user_id": user_id
    }


@api_router.post("/strategies/{strategy_id}/stop")
async def stop_strategy(strategy_id: str, user_id: str = Depends(get_current_user_id)):
    """Stop a trading strategy (requires authentication)."""
    # TODO: Implement actual strategy stopping logic
    return {
        "message": f"Strategy {strategy_id} stopped by user {user_id}", 
        "status": "inactive",
        "user_id": user_id
    }


@api_router.get("/trades")
async def get_trades(user_id: str = Depends(get_current_user_id)):
    """Get user trades (requires authentication)."""
    # TODO: Implement actual trade fetching from database
    trades = [
        {
            "id": "1",
            "symbol": "AAPL",
            "side": "buy",
            "quantity": 100,
            "entry_price": 150.00,
            "entry_time": "2023-12-01T10:00:00Z",
            "status": "open",
            "user_id": user_id
        }
    ]
    return {"trades": trades, "user_id": user_id}


@api_router.get("/portfolio")
async def get_portfolio(user_id: str = Depends(get_current_user_id)):
    """Get user portfolio (requires authentication)."""
    # TODO: Implement actual portfolio fetching from database
    portfolio = {
        "total_value": 10000.00,
        "cash": 5000.00,
        "positions": [
            {
                "symbol": "AAPL",
                "quantity": 100,
                "market_value": 15000.00,
                "unrealized_pnl": 500.00
            }
        ],
        "user_id": user_id
    }
    return portfolio