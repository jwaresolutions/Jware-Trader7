# Week 3 Phase 2: Data Provider Abstraction Layer

## Overview

This document describes the comprehensive data provider abstraction layer implemented for the trading application. The system provides a unified interface for multiple market data and trading APIs, enabling easy switching between providers while maintaining consistent data formats and error handling.

## Architecture

### Core Components

1. **Abstract Base Classes** (`data_provider_base.py`)
   - `MarketDataProviderBase`: Interface for market data operations
   - `TradingProviderBase`: Interface for trading operations  
   - `CombinedProviderBase`: Interface for providers supporting both

2. **Provider Implementations**
   - `AlpacaProvider`: Full market data + trading via Alpaca API
   - `PolygonProvider`: Enhanced market data via Polygon API

3. **Data Models & Validation**
   - Standardized Pydantic models for all data types
   - Automatic validation and type conversion
   - Consistent field naming across providers

4. **Data Normalization** (`data_normalization.py`)
   - Provider-specific data transformers
   - Timezone handling and data type standardization
   - Error handling for malformed data

5. **Configuration Management** (`provider_config.py`)
   - Environment-based configuration loading
   - Runtime provider management
   - Validation and health checking

6. **Factory & Service Layer**
   - `DataProviderFactory`: Creates provider instances
   - `DataProviderManager`: Manages multiple providers
   - `ProviderService`: High-level service interface

## Features

### ✅ Implemented Features

- **Multi-Provider Support**: Alpaca and Polygon APIs integrated
- **Unified Data Models**: Consistent data structures across all providers
- **Automatic Data Normalization**: Provider-specific responses converted to standard format
- **Configuration Management**: Environment-based setup with validation
- **Error Handling**: Comprehensive error handling with custom exceptions
- **Async/Await Support**: Full async implementation for non-blocking operations
- **Type Safety**: Complete type hints and Pydantic validation
- **Health Monitoring**: Provider health checks and status monitoring
- **Primary Provider Management**: Automatic failover capabilities
- **Runtime Provider Management**: Add/remove providers dynamically

### 📊 Supported Data Operations

#### Market Data
- Real-time quotes (bid/ask)
- Historical OHLCV bars (multiple timeframes)
- Trade data and tape
- Market status and hours
- Symbol search and metadata

#### Trading Operations (Alpaca)
- Account information and balances
- Position management
- Order placement and management
- Order history and status
- Portfolio analytics

## File Structure

```
backend/app/services/
├── data_provider_base.py      # Abstract interfaces and base models
├── data_normalization.py      # Data transformation utilities
├── alpaca_provider.py         # Alpaca API implementation
├── polygon_provider.py        # Polygon API implementation
├── data_provider_factory.py   # Factory and manager classes
├── provider_config.py         # Configuration management
├── provider_service.py        # High-level service interface
├── example_usage.py          # Usage examples and demos
└── __init__.py               # Module exports

backend/app/models/
└── market_data.py            # Extended with Pydantic models
```

## Configuration

### Environment Variables

#### Alpaca Configuration
```bash
# Required for Alpaca
ALPACA_API_KEY=your_alpaca_api_key
ALPACA_SECRET_KEY=your_alpaca_secret_key

# Optional Alpaca settings
ALPACA_BASE_URL=https://paper-api.alpaca.markets  # Paper trading (default)
ALPACA_DATA_FEED=iex                               # Data feed type
ALPACA_RAW_DATA=false                             # Raw data format

# Live trading (separate credentials recommended)
ALPACA_LIVE_API_KEY=your_live_api_key
ALPACA_LIVE_SECRET_KEY=your_live_secret_key
ALPACA_LIVE_BASE_URL=https://api.alpaca.markets
```

#### Polygon Configuration
```bash
# Required for Polygon
POLYGON_API_KEY=your_polygon_api_key

# Optional Polygon settings
POLYGON_BASE_URL=https://api.polygon.io
POLYGON_RATE_LIMIT=5        # Requests per second
POLYGON_ADJUSTED=true       # Use adjusted prices
```

## Usage Examples

### Basic Setup

```python
from app.services import initialize_provider_service, get_provider_service

# Initialize the provider service
await initialize_provider_service()

# Get the service instance
service = get_provider_service()
```

### Market Data Operations

```python
# Get primary market data provider
provider = service.get_market_data_provider()

# Get real-time quote
quote = await provider.get_quote("AAPL")
print(f"AAPL: Bid=${quote.bid}, Ask=${quote.ask}")

# Get multiple quotes
quotes = await provider.get_quotes(["AAPL", "GOOGL", "MSFT"])

# Get historical bars
from datetime import datetime, timedelta
from app.models.enums import Timeframe

end_time = datetime.now()
start_time = end_time - timedelta(days=30)

bars = await provider.get_bars(
    symbol="AAPL",
    timeframe=Timeframe.ONE_DAY,
    start=start_time,
    end=end_time
)

# Search symbols
results = await provider.search_symbols("TESLA", limit=5)
```

### Trading Operations

```python
# Get trading provider (Alpaca only)
trader = service.get_trading_provider()

# Get account info
account = await trader.get_account()
print(f"Buying Power: ${account.buying_power}")

# Get positions
positions = await trader.get_positions()
for pos in positions:
    print(f"{pos.symbol}: {pos.qty} shares, P&L: ${pos.unrealized_pl}")

# Place order
from app.models.enums import OrderSide, OrderType
from decimal import Decimal

order = await trader.place_order(
    symbol="AAPL",
    qty=Decimal("10"),
    side=OrderSide.BUY,
    order_type=OrderType.MARKET
)
print(f"Order placed: {order.id}")
```

### Provider Management

```python
# Check provider status
status = await service.get_status()
print(f"Providers: {status['providers']}")
print(f"Health: {status['health']}")

# Add provider at runtime
result = await service.add_provider_runtime(
    name="custom_alpaca",
    provider_type="alpaca",
    api_key="your_key",
    secret_key="your_secret",
    paper=True
)

# Switch primary provider
service.provider_manager.set_primary_market_data_provider("polygon")
```

## Data Models

### Quote Model
```python
class Quote:
    symbol: str
    timestamp: datetime
    bid: Decimal
    ask: Decimal
    bid_size: Optional[int]
    ask_size: Optional[int]
    exchange: Optional[str]
    asset_type: AssetType
```

### Bar Model (OHLCV)
```python
class Bar:
    symbol: str
    timestamp: datetime
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int
    vwap: Optional[Decimal]
    trade_count: Optional[int]
    exchange: Optional[str]
    asset_type: AssetType
    timeframe: Timeframe
```

### Order Model
```python
class Order:
    id: str
    symbol: str
    qty: Decimal
    filled_qty: Decimal
    order_type: OrderType
    side: OrderSide
    status: OrderStatus
    submitted_at: datetime
    filled_at: Optional[datetime]
    limit_price: Optional[Decimal]
    stop_price: Optional[Decimal]
    avg_fill_price: Optional[Decimal]
    asset_type: AssetType
```

## Error Handling

### Custom Exceptions
- `DataProviderError`: Base exception for provider errors
- `AuthenticationError`: API authentication failures
- `RateLimitError`: Rate limit exceeded

### Error Handling Pattern
```python
from app.services import DataProviderError, RateLimitError

try:
    quote = await provider.get_quote("AAPL")
except RateLimitError:
    # Handle rate limiting
    await asyncio.sleep(1)
    quote = await provider.get_quote("AAPL")
except DataProviderError as e:
    # Handle other provider errors
    logger.error(f"Provider error: {e}")
```

## Testing

### Run Examples
```bash
cd backend
python -m app.services.example_usage
```

### Manual Testing
```python
# Test provider initialization
from app.services import initialize_provider_service
result = await initialize_provider_service()
print(result)

# Test health checks
from app.services import get_provider_service
service = get_provider_service()
health = await service.provider_manager.health_check()
print(health)
```

## Performance Considerations

### Rate Limiting
- Polygon: 5 requests/second (configurable)
- Alpaca: Built-in rate limiting
- Automatic retry with exponential backoff

### Async Operations
- All operations are async/await compatible
- Non-blocking API calls using thread pools
- Concurrent operations supported

### Caching
- Ready for caching layer integration
- Timestamp-based cache invalidation
- Provider-specific cache strategies

## Security

### API Key Management
- Environment variable based configuration
- No hardcoded credentials
- Separate paper/live trading credentials
- Key validation on initialization

### Data Validation
- Pydantic models ensure data integrity
- Type checking and conversion
- Input sanitization for API calls

## Future Enhancements

### Planned Features
- **Additional Providers**: Interactive Brokers, TD Ameritrade
- **Caching Layer**: Redis-based caching for market data
- **WebSocket Support**: Real-time streaming data
- **Rate Limiting**: Intelligent rate limiting and queuing
- **Failover Logic**: Automatic provider switching
- **Data Persistence**: Historical data storage
- **Backtesting Integration**: Historical data for strategy testing

### Extension Points
- New provider implementations via abstract base classes
- Custom data normalization strategies
- Pluggable configuration sources
- Custom error handling policies

## Dependencies

### Required Packages
```
alpaca-trade-api==3.1.1
polygon-api-client==1.13.1
pydantic==2.5.0
structlog==23.2.0
python-dateutil==2.8.2
pytz==2023.3
```

### Development Dependencies
```
pytest==7.4.3
pytest-asyncio==0.21.1
mypy==1.7.1
black==23.11.0
```

## Troubleshooting

### Common Issues

1. **Import Errors**: Ensure all required packages are installed
2. **Authentication Failures**: Verify API keys in environment variables
3. **Rate Limiting**: Check provider rate limits and implement delays
4. **Data Format Issues**: Check data normalization logs

### Debug Mode
```python
import structlog
structlog.configure(level="DEBUG")
```

### Health Checks
```python
# Check provider health
service = get_provider_service()
health = await service.provider_manager.health_check()
print(health)
```

## Conclusion

The data provider abstraction layer provides a robust, scalable foundation for integrating multiple market data and trading APIs. The clean separation of concerns, comprehensive error handling, and standardized data models make it easy to add new providers and maintain consistent behavior across the application.

The system is production-ready with proper configuration management, health monitoring, and error handling, while remaining flexible enough to accommodate future enhancements and additional providers.