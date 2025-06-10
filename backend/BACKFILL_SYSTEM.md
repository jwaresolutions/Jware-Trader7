# Historical Data Backfill System

This document describes the historical data backfill system implementation for Week 4 of the trading application.

## Overview

The historical data backfill system provides comprehensive capabilities for fetching and storing large volumes of historical market data from multiple providers (Alpaca, Polygon). It includes batch processing, progress tracking, error handling, and data integrity features.

## Features

- **Multi-Provider Support**: Works with Alpaca and Polygon data providers
- **Batch Processing**: Efficiently handles large volumes of data without overwhelming APIs
- **Progress Tracking**: Real-time monitoring of backfill operations
- **Error Handling**: Robust retry logic and error recovery
- **Data Validation**: Ensures data integrity before storage
- **Flexible Configuration**: Command-line and file-based configuration options
- **Rate Limiting**: Respects API rate limits with configurable delays
- **Duplicate Handling**: Skips existing data to avoid duplicates

## Architecture

### Core Components

1. **HistoricalBackfillService** (`backend/app/services/historical_backfill.py`)
   - Main service class managing backfill operations
   - Handles provider initialization, batch processing, and progress tracking
   - Integrates with existing data provider abstractions

2. **CLI Interface** (`backend/app/cli/backfill_data.py`)
   - Command-line tool for running backfill operations
   - Progress monitoring and status checking
   - Configuration file support

3. **Configuration System**
   - Environment-based configuration in `backend/app/core/config.py`
   - JSON configuration files for complex backfill scenarios
   - Command-line parameter support

## Usage

### Prerequisites

1. Set up API credentials in environment variables:
   ```bash
   export ALPACA_API_KEY="your_alpaca_api_key"
   export ALPACA_SECRET_KEY="your_alpaca_secret_key"
   export POLYGON_API_KEY="your_polygon_api_key"
   ```

2. Ensure database is running and configured properly

### Basic Usage

1. **Simple backfill with command-line parameters:**
   ```bash
   cd backend
   python -m app.cli.backfill_data \
     --symbols AAPL,MSFT,GOOGL \
     --start-date 2024-01-01 \
     --end-date 2024-01-31 \
     --timeframes 1m,1h,1d \
     --providers alpaca,polygon
   ```

2. **Using a configuration file:**
   ```bash
   # Create configuration file
   python -m app.cli.backfill_data --example-config
   
   # Edit backfill_config.json as needed
   
   # Run backfill
   python -m app.cli.backfill_data --config backfill_config.json
   ```

3. **Monitor progress:**
   ```bash
   # List active backfills
   python -m app.cli.backfill_data --list
   
   # Check specific backfill status
   python -m app.cli.backfill_data --status backfill_20241201_143022
   
   # Monitor progress in real-time
   python -m app.cli.backfill_data --monitor backfill_20241201_143022
   ```

### Configuration Options

#### Command Line Parameters

- `--symbols`: Comma-separated list of symbols (e.g., AAPL,MSFT,GOOGL)
- `--start-date`: Start date (YYYY-MM-DD format)
- `--end-date`: End date (YYYY-MM-DD format)
- `--timeframes`: Comma-separated timeframes (1m, 5m, 15m, 30m, 1h, 4h, 1d, 1w, 1M)
- `--asset-type`: Asset type (stock, crypto, forex)
- `--providers`: Comma-separated providers (alpaca, polygon)
- `--batch-size`: Batch size for processing (default: 1000)
- `--rate-limit-delay`: Delay between API calls in seconds (default: 0.1)
- `--max-retries`: Maximum retries for failed requests (default: 3)
- `--no-skip-existing`: Do not skip existing data
- `--no-validate`: Skip data validation

#### Configuration File Format

```json
{
  "symbols": ["AAPL", "MSFT", "GOOGL"],
  "start_date": "2024-01-01",
  "end_date": "2024-12-31",
  "timeframes": ["1m", "1h", "1d"],
  "asset_type": "stock",
  "providers": ["alpaca", "polygon"],
  "batch_size": 1000,
  "rate_limit_delay": 0.1,
  "max_retries": 3,
  "retry_delay": 1.0,
  "skip_existing": true,
  "validate_data": true
}
```

## Implementation Details

### Data Flow

1. **Initialization**: Service initializes configured data providers
2. **Planning**: Calculates total work and estimates progress
3. **Processing**: Iterates through symbols and timeframes
4. **Fetching**: Retrieves data in chunks from providers with retry logic
5. **Validation**: Validates data integrity if enabled
6. **Storage**: Stores data in TimescaleDB using UPSERT for duplicate handling
7. **Progress**: Updates progress tracking throughout the process

### Error Handling

- **API Rate Limits**: Automatic backoff and retry with configurable delays
- **Provider Failures**: Falls back to alternative providers if available
- **Data Validation**: Rejects invalid data points with logging
- **Database Errors**: Transaction rollback and error logging
- **Network Issues**: Exponential backoff retry strategy

### Performance Considerations

- **Batch Processing**: Processes data in configurable chunks to optimize memory usage
- **Async Operations**: Uses async/await patterns for concurrent processing
- **Database Optimization**: Uses PostgreSQL UPSERT for efficient duplicate handling
- **Rate Limiting**: Respects API limits to avoid service disruption

### Data Storage

Data is stored in the existing `market_data` table with the following schema:

```sql
CREATE TABLE market_data (
    timestamp TIMESTAMPTZ NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    open NUMERIC(12,4) NOT NULL,
    high NUMERIC(12,4) NOT NULL,
    low NUMERIC(12,4) NOT NULL,
    close NUMERIC(12,4) NOT NULL,
    volume BIGINT NOT NULL DEFAULT 0,
    vwap NUMERIC(12,4),
    trade_count INTEGER,
    exchange VARCHAR(10),
    asset_type asset_type_enum NOT NULL DEFAULT 'stock',
    timeframe timeframe_enum NOT NULL DEFAULT '1m',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (timestamp, symbol)
);
```

## Integration with Existing System

The backfill system integrates seamlessly with the existing codebase:

- **Data Providers**: Uses the existing provider abstraction layer from Week 3
- **Data Models**: Stores data using the existing market data models
- **Database**: Uses the existing TimescaleDB setup and connection management
- **Configuration**: Extends the existing configuration system
- **Logging**: Uses the existing structured logging setup

## Examples

### Example 1: Quick Daily Data Backfill
```bash
python -m app.cli.backfill_data \
  --symbols SPY,QQQ,IWM \
  --start-date 2024-01-01 \
  --end-date 2024-12-31 \
  --timeframes 1d \
  --providers polygon
```

### Example 2: Comprehensive Intraday Backfill
```bash
python -m app.cli.backfill_data \
  --symbols AAPL,MSFT,GOOGL,TSLA,NVDA \
  --start-date 2024-11-01 \
  --end-date 2024-11-30 \
  --timeframes 1m,5m,1h \
  --providers alpaca,polygon \
  --batch-size 500 \
  --rate-limit-delay 0.2
```

### Example 3: Using Configuration File
```bash
# Create and customize config
python -m app.cli.backfill_data --example-config
# Edit backfill_config.json

# Run backfill
python -m app.cli.backfill_data --config backfill_config.json
```

## Monitoring and Troubleshooting

### Progress Monitoring

The system provides real-time progress tracking:

- **Symbol Progress**: Shows completion percentage by symbol
- **Record Progress**: Shows completion percentage by data records
- **Current Status**: Displays currently processing symbol and timeframe
- **Error Tracking**: Lists any errors encountered during processing
- **Timing Information**: Shows elapsed time and estimated completion

### Troubleshooting Common Issues

1. **API Key Issues**:
   - Verify API keys are set in environment variables
   - Check API key permissions and rate limits

2. **Database Connection Issues**:
   - Verify database is running and accessible
   - Check connection string in configuration

3. **Rate Limit Errors**:
   - Increase `rate_limit_delay` parameter
   - Use fewer providers simultaneously
   - Consider using only one provider for large backfills

4. **Memory Issues**:
   - Reduce `batch_size` parameter
   - Process smaller date ranges
   - Monitor system memory usage

## Future Enhancements

Potential improvements for future versions:

- **Parallel Processing**: Process multiple symbols concurrently
- **Resume Capability**: Resume interrupted backfills
- **Data Quality Metrics**: Advanced data validation and quality reporting
- **Incremental Updates**: Smart incremental data updates
- **Web Interface**: Browser-based backfill management
- **Scheduling**: Automated periodic backfill operations
- **Data Export**: Export backfilled data to various formats

## API Integration

The backfill service is also integrated into the main FastAPI application and can be accessed programmatically:

```python
from app.services.historical_backfill import get_backfill_service, BackfillConfig
from datetime import datetime

# Get service instance
backfill_service = get_backfill_service()

# Create configuration
config = BackfillConfig(
    symbols=['AAPL', 'MSFT'],
    start_date=datetime(2024, 1, 1),
    end_date=datetime(2024, 1, 31),
    timeframes=[Timeframe.ONE_MINUTE, Timeframe.ONE_DAY]
)

# Start backfill
backfill_id = await backfill_service.start_backfill(config)

# Monitor progress
progress = await backfill_service.get_backfill_progress(backfill_id)
```

This allows the backfill system to be integrated into web interfaces, automated workflows, and other parts of the trading application.