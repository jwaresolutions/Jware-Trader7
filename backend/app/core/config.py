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
    
    # Enhanced Caching Configuration
    CACHE_TTL: int = Field(default=300)  # 5 minutes - default TTL
    
    # Cache TTL Settings (in seconds)
    CACHE_TTL_MARKET_DATA: int = Field(default=30)  # Real-time market data
    CACHE_TTL_HISTORICAL_DATA: int = Field(default=3600)  # 1 hour for historical data
    CACHE_TTL_QUALITY_METRICS: int = Field(default=300)  # 5 minutes for quality metrics
    CACHE_TTL_PROVIDER_RESPONSES: int = Field(default=120)  # 2 minutes for API responses
    CACHE_TTL_USER_DATA: int = Field(default=900)  # 15 minutes for user data
    CACHE_TTL_CONFIGURATION: int = Field(default=1800)  # 30 minutes for config data
    
    # Cache Strategy Settings
    CACHE_ENABLED: bool = Field(default=True)
    CACHE_COMPRESSION_ENABLED: bool = Field(default=True)
    CACHE_COMPRESSION_THRESHOLD: int = Field(default=1024)  # Compress data > 1KB
    
    # Cache Warming Settings
    CACHE_WARMING_ENABLED: bool = Field(default=True)
    CACHE_WARMING_POPULAR_SYMBOLS: List[str] = Field(
        default=["AAPL", "GOOGL", "MSFT", "TSLA", "AMZN", "NVDA", "META", "SPY", "QQQ"]
    )
    CACHE_WARMING_BATCH_SIZE: int = Field(default=50)
    CACHE_WARMING_INTERVAL_MINUTES: int = Field(default=15)
    
    # Cache Clustering & High Availability
    REDIS_CLUSTER_ENABLED: bool = Field(default=False)
    REDIS_CLUSTER_NODES: List[str] = Field(default=[])
    REDIS_SENTINEL_ENABLED: bool = Field(default=False)
    REDIS_SENTINEL_HOSTS: List[str] = Field(default=[])
    REDIS_SENTINEL_SERVICE_NAME: str = Field(default="mymaster")
    
    # Cache Performance Settings
    CACHE_MAX_CONNECTIONS: int = Field(default=50)
    CACHE_CONNECTION_POOL_SIZE: int = Field(default=20)
    CACHE_HEALTH_CHECK_INTERVAL: int = Field(default=30)
    
    # Cache Statistics & Monitoring
    CACHE_STATISTICS_ENABLED: bool = Field(default=True)
    CACHE_STATISTICS_RETENTION_HOURS: int = Field(default=24)
    CACHE_HIT_RATIO_THRESHOLD: float = Field(default=0.7)  # Alert if hit ratio < 70%
    
    # Historical Data Backfill
    BACKFILL_BATCH_SIZE: int = Field(default=1000)
    BACKFILL_RATE_LIMIT_DELAY: float = Field(default=0.1)
    BACKFILL_MAX_RETRIES: int = Field(default=3)
    BACKFILL_RETRY_DELAY: float = Field(default=1.0)
    BACKFILL_DEFAULT_PROVIDERS: List[str] = Field(default=["alpaca", "polygon"])
    
    # Data Quality
    DATA_QUALITY_ENABLED: bool = Field(default=True)
    DATA_QUALITY_REALTIME_VALIDATION: bool = Field(default=True)
    DATA_QUALITY_ANOMALY_DETECTION: bool = Field(default=True)
    DATA_QUALITY_MIN_OVERALL_SCORE: float = Field(default=0.80)
    DATA_QUALITY_CACHE_TTL: int = Field(default=300)  # 5 minutes
    
    # Anomaly Detection
    ANOMALY_PRICE_ZSCORE_THRESHOLD: float = Field(default=3.0)
    ANOMALY_VOLUME_ZSCORE_THRESHOLD: float = Field(default=3.0)
    ANOMALY_MIN_CONFIDENCE: float = Field(default=0.7)
    ANOMALY_CONTEXT_WINDOW_DAYS: int = Field(default=30)
    
    # Quality Alerts
    QUALITY_ALERTS_ENABLED: bool = Field(default=True)
    QUALITY_ALERT_WEBHOOK_URL: str = Field(default="")
    QUALITY_ALERT_EMAIL_RECIPIENTS: List[str] = Field(default=[])
    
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