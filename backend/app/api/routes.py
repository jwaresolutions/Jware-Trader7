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
    try:
        async with db_manager.session_factory() as session:
            from app.models.strategy import Strategy
            from sqlalchemy import select
            
            # Query strategies for the current user
            stmt = select(Strategy).where(Strategy.user_id == user_id)
            result = await session.execute(stmt)
            strategies = result.scalars().all()
            
            # Convert to dictionary format
            strategy_list = [strategy.to_summary() for strategy in strategies]
            
            return {"strategies": strategy_list, "user_id": user_id, "count": len(strategy_list)}
            
    except Exception as e:
        logger.error(f"Error fetching strategies for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch strategies"
        )


@api_router.get("/backtest-results")
async def get_backtest_results(user_id: str = Depends(get_current_user_id)):
    """Get backtest results (requires authentication)."""
    try:
        async with db_manager.session_factory() as session:
            from app.models.backtest import BacktestResult
            from app.models.strategy import Strategy
            from sqlalchemy import select
            from sqlalchemy.orm import selectinload
            
            # Query backtest results with strategy information for the current user
            stmt = (
                select(BacktestResult)
                .join(Strategy)
                .where(Strategy.user_id == user_id)
                .options(selectinload(BacktestResult.strategy))
                .order_by(BacktestResult.created_at.desc())
            )
            result = await session.execute(stmt)
            backtest_results = result.scalars().all()
            
            # Convert to dictionary format with strategy names
            results_list = []
            for backtest in backtest_results:
                result_dict = backtest.to_summary()
                result_dict["strategy_name"] = backtest.strategy.name if backtest.strategy else "Unknown"
                results_list.append(result_dict)
            
            return {"results": results_list, "user_id": user_id, "count": len(results_list)}
            
    except Exception as e:
        logger.error(f"Error fetching backtest results for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch backtest results"
        )


@api_router.post("/strategies/{strategy_id}/start")
async def start_strategy(strategy_id: str, user_id: str = Depends(get_current_user_id)):
    """Start a trading strategy (requires authentication)."""
    try:
        async with db_manager.session_factory() as session:
            from app.models.strategy import Strategy
            from sqlalchemy import select
            from uuid import UUID
            
            # Find the strategy
            stmt = select(Strategy).where(
                Strategy.id == UUID(strategy_id),
                Strategy.user_id == user_id
            )
            result = await session.execute(stmt)
            strategy = result.scalar_one_or_none()
            
            if not strategy:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Strategy not found"
                )
            
            # Update strategy status
            strategy.is_active = True
            await session.commit()
            
            logger.info(f"Strategy {strategy_id} started by user {user_id}")
            return {
                "message": f"Strategy '{strategy.name}' started successfully",
                "strategy_id": strategy_id,
                "status": "active",
                "user_id": user_id
            }
            
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid strategy ID format"
        )
    except Exception as e:
        logger.error(f"Error starting strategy {strategy_id} for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to start strategy"
        )


@api_router.post("/strategies/{strategy_id}/stop")
async def stop_strategy(strategy_id: str, user_id: str = Depends(get_current_user_id)):
    """Stop a trading strategy (requires authentication)."""
    try:
        async with db_manager.session_factory() as session:
            from app.models.strategy import Strategy
            from sqlalchemy import select
            from uuid import UUID
            
            # Find the strategy
            stmt = select(Strategy).where(
                Strategy.id == UUID(strategy_id),
                Strategy.user_id == user_id
            )
            result = await session.execute(stmt)
            strategy = result.scalar_one_or_none()
            
            if not strategy:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Strategy not found"
                )
            
            # Update strategy status
            strategy.is_active = False
            await session.commit()
            
            logger.info(f"Strategy {strategy_id} stopped by user {user_id}")
            return {
                "message": f"Strategy '{strategy.name}' stopped successfully",
                "strategy_id": strategy_id,
                "status": "inactive",
                "user_id": user_id
            }
            
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid strategy ID format"
        )
    except Exception as e:
        logger.error(f"Error stopping strategy {strategy_id} for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to stop strategy"
        )


@api_router.get("/trades")
async def get_trades(user_id: str = Depends(get_current_user_id)):
    """Get user trades (requires authentication)."""
    try:
        async with db_manager.session_factory() as session:
            from app.models.trade import Trade
            from app.models.strategy import Strategy
            from sqlalchemy import select
            from sqlalchemy.orm import selectinload
            
            # Query trades with strategy information for the current user
            stmt = (
                select(Trade)
                .join(Strategy)
                .where(Strategy.user_id == user_id)
                .options(selectinload(Trade.strategy))
                .order_by(Trade.entry_time.desc())
                .limit(100)  # Limit to most recent 100 trades
            )
            result = await session.execute(stmt)
            trades = result.scalars().all()
            
            # Convert to dictionary format with additional status info
            trades_list = []
            for trade in trades:
                trade_dict = trade.to_summary()
                trade_dict["strategy_name"] = trade.strategy.name if trade.strategy else "Unknown"
                trade_dict["status"] = "open" if trade.is_open else "closed"
                trades_list.append(trade_dict)
            
            return {"trades": trades_list, "user_id": user_id, "count": len(trades_list)}
            
    except Exception as e:
        logger.error(f"Error fetching trades for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch trades"
        )


@api_router.get("/portfolio")
async def get_portfolio(user_id: str = Depends(get_current_user_id)):
    """Get user portfolio (requires authentication)."""
    try:
        async with db_manager.session_factory() as session:
            from app.models.trading import Position, TradingAccount
            from sqlalchemy import select, func
            from sqlalchemy.orm import selectinload
            
            # Get user's trading account
            stmt = select(TradingAccount).where(TradingAccount.user_id == user_id)
            result = await session.execute(stmt)
            account = result.scalar_one_or_none()
            
            if not account:
                # Return empty portfolio if no account exists
                return {
                    "total_value": 0.00,
                    "cash": 0.00,
                    "positions": [],
                    "user_id": user_id,
                    "account_status": "no_account"
                }
            
            # Get current positions
            positions_stmt = select(Position).where(
                Position.account_id == account.id,
                Position.quantity != 0  # Only active positions
            )
            positions_result = await session.execute(positions_stmt)
            positions = positions_result.scalars().all()
            
            # Calculate portfolio metrics
            total_position_value = sum(
                float(pos.market_value or 0) for pos in positions
            )
            total_unrealized_pnl = sum(
                float(pos.unrealized_pnl or 0) for pos in positions
            )
            
            portfolio = {
                "total_value": float(account.equity or 0),
                "cash": float(account.current_balance or 0),
                "buying_power": float(account.buying_power or 0),
                "positions": [
                    {
                        "symbol": pos.symbol,
                        "quantity": float(pos.quantity),
                        "side": pos.side.value if pos.side else "flat",
                        "avg_entry_price": float(pos.avg_entry_price or 0),
                        "current_price": float(pos.current_price or 0),
                        "market_value": float(pos.market_value or 0),
                        "unrealized_pnl": float(pos.unrealized_pnl or 0),
                        "cost_basis": float(pos.cost_basis or 0)
                    }
                    for pos in positions
                ],
                "total_position_value": total_position_value,
                "total_unrealized_pnl": total_unrealized_pnl,
                "account_type": account.account_type.value if account.account_type else "paper",
                "user_id": user_id
            }
            
            return portfolio
            
    except Exception as e:
        logger.error(f"Error fetching portfolio for user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch portfolio"
        )