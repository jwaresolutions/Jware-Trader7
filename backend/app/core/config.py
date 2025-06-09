"""
Application configuration settings using Pydantic Settings.
"""

from pydantic_settings import BaseSettings
from pydantic import Field
from typing import List, Optional
import os


class Settings(BaseSettings):
    """Application settings."""
    
    # Application
    ENVIRONMENT: str = Field(default="development")
    LOG_LEVEL: str = Field(default="info")
    
    # Database
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://trading_user:trading_password@localhost:5432/trading_db"
    )
    
    # Redis
    REDIS_URL: str = Field(default="redis://localhost:6379")
    
    # API Keys
    ALPACA_API_KEY: str = Field(default="")
    ALPACA_SECRET_KEY: str = Field(default="")
    ALPACA_BASE_URL: str = Field(default="https://paper-api.alpaca.markets")  # Paper trading by default
    
    POLYGON_API_KEY: str = Field(default="")
    POLYGON_BASE_URL: str = Field(default="https://api.polygon.io")
    
    # Security
    SECRET_KEY: str = Field(default="your-secret-key-change-in-production")
    ALGORITHM: str = Field(default="HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=30)
    
    # CORS
    ALLOWED_ORIGINS: List[str] = Field(
        default=["http://localhost:3000", "http://127.0.0.1:3000"]
    )
    
    # Trading
    DEFAULT_PAPER_TRADING: bool = Field(default=True)
    MAX_POSITION_SIZE: float = Field(default=10000.0)  # Maximum position size in USD
    MAX_DAILY_LOSS: float = Field(default=1000.0)  # Maximum daily loss in USD
    
    # Market Data
    MARKET_DATA_PROVIDER: str = Field(default="polygon")  # polygon or alpaca
    REAL_TIME_STREAMING: bool = Field(default=False)  # Enable real-time streaming
    
    # Backtesting
    MAX_BACKTEST_YEARS: int = Field(default=5)
    DEFAULT_INITIAL_CAPITAL: float = Field(default=100000.0)
    DEFAULT_COMMISSION: float = Field(default=0.005)  # $0.005 per share
    
    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = Field(default=60)
    
    # Caching
    CACHE_TTL: int = Field(default=300)  # 5 minutes
    
    # WebSocket
    WS_HEARTBEAT_INTERVAL: int = Field(default=30)  # seconds
    
    class Config:
        env_file = ".env"
        case_sensitive = True


# Create settings instance
settings = Settings()

# Validate required API keys in production
if settings.ENVIRONMENT == "production":
    required_keys = [
        "ALPACA_API_KEY",
        "ALPACA_SECRET_KEY", 
        "POLYGON_API_KEY"
    ]
    
    missing_keys = []
    for key in required_keys:
        if not getattr(settings, key):
            missing_keys.append(key)
    
    if missing_keys:
        raise ValueError(f"Missing required API keys in production: {missing_keys}")

# Database configuration validation
if not settings.DATABASE_URL:
    raise ValueError("DATABASE_URL is required")

if not settings.REDIS_URL:
    raise ValueError("REDIS_URL is required")