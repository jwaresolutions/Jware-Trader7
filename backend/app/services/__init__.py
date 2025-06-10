"""
Services module for the trading application.

This module provides data provider abstraction layer with support for
multiple market data and trading APIs including Alpaca and Polygon.
"""

from .data_provider_base import (
    MarketDataProviderBase,
    TradingProviderBase,
    CombinedProviderBase,
    Quote,
    Bar,
    Trade,
    Position,
    Order,
    Account,
    DataProviderError,
    AuthenticationError,
    RateLimitError,
)

from .data_normalization import (
    DataNormalizer,
    AlpacaDataNormalizer,
    PolygonDataNormalizer,
)

from .alpaca_provider import AlpacaProvider
from .polygon_provider import PolygonProvider

from .data_provider_factory import (
    DataProviderFactory,
    DataProviderManager,
    ProviderType,
    get_provider_manager,
)

from .provider_config import (
    ProviderConfig,
    ProviderConfigManager,
    ProviderConfigType,
    get_config_manager,
)

from .market_data_service import MarketDataService
from .websocket_manager import *
from .historical_backfill import (
    HistoricalBackfillService,
    BackfillConfig,
    BackfillStatus,
    BackfillProgress,
    get_backfill_service,
)

__all__ = [
    # Base classes and models
    "MarketDataProviderBase",
    "TradingProviderBase",
    "CombinedProviderBase",
    "Quote",
    "Bar",
    "Trade",
    "Position",
    "Order",
    "Account",
    "DataProviderError",
    "AuthenticationError",
    "RateLimitError",
    
    # Data normalization
    "DataNormalizer",
    "AlpacaDataNormalizer",
    "PolygonDataNormalizer",
    
    # Provider implementations
    "AlpacaProvider",
    "PolygonProvider",
    
    # Factory and management
    "DataProviderFactory",
    "DataProviderManager",
    "ProviderType",
    "get_provider_manager",
    
    # Configuration
    "ProviderConfig",
    "ProviderConfigManager",
    "ProviderConfigType",
    "get_config_manager",
    
    # Legacy services
    "MarketDataService",
    
    # Historical data backfill
    "HistoricalBackfillService",
    "BackfillConfig",
    "BackfillStatus",
    "BackfillProgress",
    "get_backfill_service",
]