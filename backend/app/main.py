"""
Main FastAPI application entry point.
"""

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging

# Socket.IO integration
import socketio
from socketio import ASGIApp

# Import API routers
from .api import backtesting, strategies, trading, settings, multi_asset_trading, analyst_data

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create Socket.IO server
sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins="*")
socket_app = ASGIApp(sio)

# Create FastAPI app
app = FastAPI(
    title="JWare Trader API",
    description="Automated Stock Trading Platform API",
    version="1.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Socket.IO ASGI app under /socket.io
app.mount("/socket.io", socket_app)

# Store runtime configuration on app state
_paper_flag = os.getenv("PAPER_TRADING") or os.getenv("DEFAULT_PAPER_TRADING", "true")
app.state.paper_trading = str(_paper_flag).lower() in ("1", "true", "yes")
_live_flag = os.getenv("LIVE_TRADING", "false")
app.state.live_trading = str(_live_flag).lower() in ("1", "true", "yes")

# Include API routers
app.include_router(strategies.router)
app.include_router(backtesting.router)
app.include_router(trading.router)  # New Phase 7 trading endpoints
app.include_router(settings.router)  # New settings endpoints for API key configuration
app.include_router(multi_asset_trading.router)  # New Week 16 multi-asset trading endpoints
app.include_router(analyst_data.router)  # New Week 17 analyst data endpoints

# Socket.IO event handlers
@sio.event
async def connect(sid, environ):
    logger.info(f"Socket.IO client connected: {sid}")

@sio.event
async def disconnect(sid):
    logger.info(f"Socket.IO client disconnected: {sid}")

# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return JSONResponse({
        "status": "healthy",
        "environment": os.getenv("ENVIRONMENT", "development"),
        "version": "1.0.0",
        "phase": "7",
        "features": [
            "market_data",
            "strategies",
            "backtesting",
            "trading_integration"  # New in Phase 7
        ],
        "paper_trading": app.state.paper_trading,
        "live_trading": app.state.live_trading
    })

# Root endpoint
@app.get("/")
async def root():
    """Root endpoint with API information."""
    return JSONResponse({
        "message": "JWare Trader API - Phase 7: Trading Integration",
        "version": "1.0.0",
        "documentation": "/docs",
        "health": "/health",
        "features": {
            "market_data": "/api/v1/market-data/*",
            "strategies": "/api/v1/strategies/*",
            "backtesting": "/api/v1/backtesting/*",
            "trading": "/api/v1/trading/*"  # New in Phase 7
        }
    })

# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Global exception handler for unhandled errors."""
    logger.error(f"Unhandled exception: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "type": "internal_error"
        }
    )

# API endpoints summary endpoint
@app.get("/api/v1/endpoints")
async def list_endpoints():
    """List all available API endpoints."""
    return JSONResponse({
        "trading_endpoints": {
            "orders": {
                "POST /api/v1/trading/orders": "Create new trading order",
                "GET /api/v1/trading/orders": "Get order history",
                "GET /api/v1/trading/orders/{id}": "Get specific order",
                "DELETE /api/v1/trading/orders/{id}": "Cancel order"
            },
            "positions": {
                "GET /api/v1/trading/positions": "Get current positions",
                "GET /api/v1/trading/positions/summary": "Get position summary",
                "POST /api/v1/trading/positions/update-prices": "Update position prices"
            },
            "accounts": {
                "GET /api/v1/trading/accounts": "Get trading accounts",
                "POST /api/v1/trading/accounts": "Create trading account"
            },
            "risk": {
                "GET /api/v1/trading/risk-events": "Get risk events",
                "POST /api/v1/trading/emergency-stop": "Emergency stop trading"
            }
        },
        "existing_endpoints": {
            "market_data": "GET /api/v1/market-data/*",
            "strategies": "GET /api/v1/strategies/*", 
            "backtesting": "POST /api/v1/backtesting/*"
        }
    })

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)