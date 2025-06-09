"""
Main FastAPI application entry point for the automated trading system.
"""

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from contextlib import asynccontextmanager
import structlog

from app.core.config import settings
from app.core.database import init_db, close_db
from app.core.redis import init_redis, close_redis
from app.api.routes import api_router
from app.services.websocket_manager import WebSocketManager
from app.services.market_data_service import MarketDataService

# Initialize structured logging
structlog.configure(
    processors=[
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
        structlog.processors.JSONRenderer()
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    cache_logger_on_first_use=True,
)

logger = structlog.get_logger()

# WebSocket manager instance
websocket_manager = WebSocketManager()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown."""
    logger.info("Starting up trading application")
    
    # Initialize database
    await init_db()
    logger.info("Database initialized")
    
    # Initialize Redis
    await init_redis()
    logger.info("Redis initialized")
    
    # Initialize market data service
    market_data_service = MarketDataService()
    app.state.market_data_service = market_data_service
    
    # Start background tasks if needed
    if settings.ENVIRONMENT == "production":
        # Start real-time data streaming
        await market_data_service.start_streaming()
        logger.info("Market data streaming started")
    
    yield
    
    # Shutdown
    logger.info("Shutting down trading application")
    
    # Stop market data streaming
    if hasattr(app.state, 'market_data_service'):
        await app.state.market_data_service.stop_streaming()
        logger.info("Market data streaming stopped")
    
    # Close connections
    await close_redis()
    await close_db()
    logger.info("Application shutdown complete")

# Create FastAPI application
app = FastAPI(
    title="Automated Trading System",
    description="A comprehensive trading platform with strategy building, backtesting, and live trading capabilities",
    version="1.0.0",
    docs_url="/docs" if settings.ENVIRONMENT == "development" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT == "development" else None,
    lifespan=lifespan
)

# Add middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(GZipMiddleware, minimum_size=1000)

# Include API routes
app.include_router(api_router, prefix="/api/v1")

@app.get("/health")
async def health_check():
    """Health check endpoint for monitoring."""
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT,
        "version": "1.0.0"
    }

@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "message": "Automated Trading System API",
        "version": "1.0.0",
        "docs": "/docs" if settings.ENVIRONMENT == "development" else None
    }

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    """WebSocket endpoint for real-time data streaming."""
    await websocket_manager.connect(websocket, client_id)
    logger.info(f"WebSocket client connected: {client_id}")
    
    try:
        while True:
            # Keep connection alive and handle incoming messages
            data = await websocket.receive_text()
            logger.debug(f"Received WebSocket message from {client_id}: {data}")
            
            # Handle different message types
            if data == "ping":
                await websocket.send_text("pong")
            elif data.startswith("subscribe:"):
                # Handle subscription requests
                symbol = data.split(":", 1)[1]
                await websocket_manager.subscribe_to_symbol(client_id, symbol)
                logger.info(f"Client {client_id} subscribed to {symbol}")
            elif data.startswith("unsubscribe:"):
                # Handle unsubscription requests
                symbol = data.split(":", 1)[1]
                await websocket_manager.unsubscribe_from_symbol(client_id, symbol)
                logger.info(f"Client {client_id} unsubscribed from {symbol}")
            
    except WebSocketDisconnect:
        logger.info(f"WebSocket client disconnected: {client_id}")
    except Exception as e:
        logger.error(f"WebSocket error for client {client_id}: {e}")
    finally:
        await websocket_manager.disconnect(client_id)

# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Global exception handler for unhandled errors."""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return {
        "error": "Internal server error",
        "detail": str(exc) if settings.ENVIRONMENT == "development" else "An error occurred"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.ENVIRONMENT == "development",
        log_config=None  # Use structlog instead
    )