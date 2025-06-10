#!/usr/bin/env python3
"""
CLI script for running historical data backfill operations.

Usage:
    python -m app.cli.backfill_data --symbols AAPL,MSFT,GOOGL --start-date 2024-01-01 --end-date 2024-12-31
    python -m app.cli.backfill_data --config config.json
    python -m app.cli.backfill_data --status backfill_20241201_143022
"""

import asyncio
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional
import structlog

# Setup basic logging for CLI
import logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

from ..core.config import settings
from ..core.database import init_db
from ..models.enums import AssetType, Timeframe
from ..services.historical_backfill import (
    HistoricalBackfillService, BackfillConfig, ProviderType, get_backfill_service
)
from ..services.data_provider_factory import ProviderType

logger = structlog.get_logger()


def parse_date(date_str: str) -> datetime:
    """Parse date string to datetime object."""
    try:
        # Try different date formats
        for fmt in ['%Y-%m-%d', '%Y-%m-%d %H:%M:%S', '%Y-%m-%dT%H:%M:%S']:
            try:
                dt = datetime.strptime(date_str, fmt)
                return dt.replace(tzinfo=timezone.utc)
            except ValueError:
                continue
        
        raise ValueError(f"Unable to parse date: {date_str}")
    
    except Exception as e:
        print(f"Error parsing date '{date_str}': {e}")
        sys.exit(1)


def parse_symbols(symbols_str: str) -> List[str]:
    """Parse comma-separated symbols string."""
    return [s.strip().upper() for s in symbols_str.split(',') if s.strip()]


def parse_timeframes(timeframes_str: str) -> List[Timeframe]:
    """Parse comma-separated timeframes string."""
    timeframe_map = {
        '1m': Timeframe.ONE_MINUTE,
        '5m': Timeframe.FIVE_MINUTES,
        '15m': Timeframe.FIFTEEN_MINUTES,
        '30m': Timeframe.THIRTY_MINUTES,
        '1h': Timeframe.ONE_HOUR,
        '4h': Timeframe.FOUR_HOURS,
        '1d': Timeframe.ONE_DAY,
        '1w': Timeframe.ONE_WEEK,
        '1M': Timeframe.ONE_MONTH,
        'minute': Timeframe.ONE_MINUTE,
        'hour': Timeframe.ONE_HOUR,
        'day': Timeframe.ONE_DAY,
        'daily': Timeframe.ONE_DAY,
        'week': Timeframe.ONE_WEEK,
        'month': Timeframe.ONE_MONTH,
    }
    
    timeframes = []
    for tf_str in timeframes_str.split(','):
        tf_str = tf_str.strip().lower()
        if tf_str in timeframe_map:
            timeframes.append(timeframe_map[tf_str])
        else:
            print(f"Unknown timeframe: {tf_str}")
            print(f"Available timeframes: {', '.join(timeframe_map.keys())}")
            sys.exit(1)
    
    return timeframes


def parse_providers(providers_str: str) -> List[ProviderType]:
    """Parse comma-separated providers string."""
    provider_map = {
        'alpaca': ProviderType.ALPACA,
        'polygon': ProviderType.POLYGON,
    }
    
    providers = []
    for provider_str in providers_str.split(','):
        provider_str = provider_str.strip().lower()
        if provider_str in provider_map:
            providers.append(provider_map[provider_str])
        else:
            print(f"Unknown provider: {provider_str}")
            print(f"Available providers: {', '.join(provider_map.keys())}")
            sys.exit(1)
    
    return providers


def load_config_from_file(config_path: str) -> BackfillConfig:
    """Load backfill configuration from JSON file."""
    try:
        config_file = Path(config_path)
        if not config_file.exists():
            print(f"Configuration file not found: {config_path}")
            sys.exit(1)
        
        with open(config_file, 'r') as f:
            config_data = json.load(f)
        
        # Parse configuration
        symbols = config_data.get('symbols', [])
        if isinstance(symbols, str):
            symbols = parse_symbols(symbols)
        
        start_date = parse_date(config_data['start_date'])
        end_date = parse_date(config_data['end_date'])
        
        timeframes_str = config_data.get('timeframes', '1m')
        if isinstance(timeframes_str, list):
            timeframes_str = ','.join(timeframes_str)
        timeframes = parse_timeframes(timeframes_str)
        
        providers_str = config_data.get('providers', 'alpaca')
        if isinstance(providers_str, list):
            providers_str = ','.join(providers_str)
        providers = parse_providers(providers_str)
        
        asset_type = AssetType(config_data.get('asset_type', 'stock').upper())
        
        return BackfillConfig(
            symbols=symbols,
            start_date=start_date,
            end_date=end_date,
            timeframes=timeframes,
            asset_type=asset_type,
            providers=providers,
            batch_size=config_data.get('batch_size', 1000),
            rate_limit_delay=config_data.get('rate_limit_delay', 0.1),
            max_retries=config_data.get('max_retries', 3),
            retry_delay=config_data.get('retry_delay', 1.0),
            skip_existing=config_data.get('skip_existing', True),
            validate_data=config_data.get('validate_data', True)
        )
    
    except Exception as e:
        print(f"Error loading configuration file: {e}")
        sys.exit(1)


def get_provider_configs() -> Dict[ProviderType, Dict[str, Any]]:
    """Get provider configurations from environment variables."""
    configs = {}
    
    # Alpaca configuration
    alpaca_api_key = getattr(settings, 'ALPACA_API_KEY', None)
    alpaca_secret_key = getattr(settings, 'ALPACA_SECRET_KEY', None)
    
    if alpaca_api_key and alpaca_secret_key:
        configs[ProviderType.ALPACA] = {
            'api_key': alpaca_api_key,
            'secret_key': alpaca_secret_key,
            'paper': getattr(settings, 'ALPACA_PAPER', True)
        }
        print("✓ Alpaca provider configured")
    else:
        print("✗ Alpaca provider not configured (missing API keys)")
    
    # Polygon configuration
    polygon_api_key = getattr(settings, 'POLYGON_API_KEY', None)
    
    if polygon_api_key:
        configs[ProviderType.POLYGON] = {
            'api_key': polygon_api_key
        }
        print("✓ Polygon provider configured")
    else:
        print("✗ Polygon provider not configured (missing API key)")
    
    if not configs:
        print("Error: No data providers configured. Please set API keys in environment variables.")
        print("Required variables:")
        print("  - ALPACA_API_KEY and ALPACA_SECRET_KEY for Alpaca")
        print("  - POLYGON_API_KEY for Polygon")
        sys.exit(1)
    
    return configs


async def run_backfill(config: BackfillConfig) -> str:
    """Run the backfill operation."""
    print("\n" + "="*60)
    print("HISTORICAL DATA BACKFILL")
    print("="*60)
    print(f"Symbols: {', '.join(config.symbols)}")
    print(f"Date range: {config.start_date.date()} to {config.end_date.date()}")
    print(f"Timeframes: {', '.join([tf.value for tf in config.timeframes])}")
    print(f"Providers: {', '.join([p.value for p in config.providers])}")
    print(f"Asset type: {config.asset_type.value}")
    print(f"Batch size: {config.batch_size}")
    print(f"Skip existing: {config.skip_existing}")
    print("="*60)
    
    # Initialize database
    print("Initializing database...")
    await init_db()
    
    # Get backfill service
    backfill_service = get_backfill_service()
    
    # Initialize providers
    print("Initializing data providers...")
    provider_configs = get_provider_configs()
    await backfill_service.initialize_providers(provider_configs)
    
    # Start backfill
    print("Starting backfill operation...")
    backfill_id = await backfill_service.start_backfill(config)
    print(f"Backfill started with ID: {backfill_id}")
    
    return backfill_id


async def monitor_backfill(backfill_id: str) -> None:
    """Monitor backfill progress."""
    backfill_service = get_backfill_service()
    
    print(f"\nMonitoring backfill {backfill_id}...")
    print("Press Ctrl+C to stop monitoring (backfill will continue)")
    
    try:
        while True:
            progress = await backfill_service.get_backfill_progress(backfill_id)
            if not progress:
                print("Backfill not found!")
                break
            
            # Clear screen and show progress
            print("\033[H\033[J", end="")  # Clear screen
            print(f"Backfill ID: {backfill_id}")
            print(f"Status: {progress.status.value.upper()}")
            print(f"Current Symbol: {progress.current_symbol or 'N/A'}")
            print(f"Current Timeframe: {progress.current_timeframe.value if progress.current_timeframe else 'N/A'}")
            print(f"Symbols Progress: {progress.completed_symbols}/{progress.total_symbols} ({progress.symbol_progress_percent:.1f}%)")
            print(f"Records Progress: {progress.processed_records}/{progress.total_records} ({progress.record_progress_percent:.1f}%)")
            print(f"Failed Records: {progress.failed_records}")
            print(f"Elapsed Time: {progress.elapsed_time}")
            
            if progress.errors:
                print(f"\nRecent Errors ({len(progress.errors)}):")
                for error in progress.errors[-5:]:  # Show last 5 errors
                    print(f"  - {error}")
            
            if progress.status.value in ['completed', 'failed', 'cancelled']:
                print(f"\nBackfill {progress.status.value}!")
                break
            
            await asyncio.sleep(2)  # Update every 2 seconds
    
    except KeyboardInterrupt:
        print("\nStopped monitoring. Backfill continues in background.")


async def show_status(backfill_id: str) -> None:
    """Show status of a specific backfill."""
    backfill_service = get_backfill_service()
    
    # Initialize database for status check
    await init_db()
    
    progress = await backfill_service.get_backfill_progress(backfill_id)
    if not progress:
        print(f"Backfill {backfill_id} not found!")
        return
    
    print(f"\nBackfill Status: {backfill_id}")
    print("="*50)
    print(f"Status: {progress.status.value.upper()}")
    print(f"Start Time: {progress.start_time}")
    print(f"End Time: {progress.end_time or 'Running'}")
    print(f"Elapsed Time: {progress.elapsed_time}")
    print(f"Current Symbol: {progress.current_symbol or 'N/A'}")
    print(f"Current Timeframe: {progress.current_timeframe.value if progress.current_timeframe else 'N/A'}")
    print(f"Symbols: {progress.completed_symbols}/{progress.total_symbols} ({progress.symbol_progress_percent:.1f}%)")
    print(f"Records: {progress.processed_records}/{progress.total_records} ({progress.record_progress_percent:.1f}%)")
    print(f"Failed Records: {progress.failed_records}")
    
    if progress.errors:
        print(f"\nErrors ({len(progress.errors)}):")
        for error in progress.errors:
            print(f"  - {error}")


async def list_backfills() -> None:
    """List all active backfills."""
    backfill_service = get_backfill_service()
    
    # Initialize database
    await init_db()
    
    backfills = await backfill_service.list_backfills()
    
    if not backfills:
        print("No active backfills found.")
        return
    
    print("\nActive Backfills:")
    print("="*80)
    print(f"{'ID':<25} {'Status':<12} {'Progress':<15} {'Start Time':<20}")
    print("-"*80)
    
    for backfill_id, progress in backfills.items():
        progress_str = f"{progress.symbol_progress_percent:.1f}%"
        start_time_str = progress.start_time.strftime('%Y-%m-%d %H:%M') if progress.start_time else 'N/A'
        print(f"{backfill_id:<25} {progress.status.value:<12} {progress_str:<15} {start_time_str:<20}")


def create_example_config() -> None:
    """Create an example configuration file."""
    config = {
        "symbols": ["AAPL", "MSFT", "GOOGL", "TSLA", "NVDA"],
        "start_date": "2024-01-01",
        "end_date": "2024-12-31",
        "timeframes": ["1m", "1h", "1d"],
        "asset_type": "stock",
        "providers": ["alpaca", "polygon"],
        "batch_size": 1000,
        "rate_limit_delay": 0.1,
        "max_retries": 3,
        "retry_delay": 1.0,
        "skip_existing": True,
        "validate_data": True
    }
    
    config_file = Path("backfill_config.json")
    with open(config_file, 'w') as f:
        json.dump(config, f, indent=2)
    
    print(f"Example configuration saved to: {config_file}")
    print("Edit this file and use with: python -m app.cli.backfill_data --config backfill_config.json")


def main():
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(
        description="Historical data backfill tool",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Backfill specific symbols
  python -m app.cli.backfill_data --symbols AAPL,MSFT --start-date 2024-01-01 --end-date 2024-01-31

  # Use configuration file
  python -m app.cli.backfill_data --config config.json

  # Check status
  python -m app.cli.backfill_data --status backfill_20241201_143022

  # List all backfills
  python -m app.cli.backfill_data --list

  # Create example config
  python -m app.cli.backfill_data --example-config
        """
    )
    
    # Main options
    parser.add_argument('--symbols', help='Comma-separated list of symbols (e.g., AAPL,MSFT,GOOGL)')
    parser.add_argument('--start-date', help='Start date (YYYY-MM-DD)')
    parser.add_argument('--end-date', help='End date (YYYY-MM-DD)')
    parser.add_argument('--timeframes', default='1m', help='Comma-separated timeframes (default: 1m)')
    parser.add_argument('--asset-type', default='stock', choices=['stock', 'crypto', 'forex'], help='Asset type')
    parser.add_argument('--providers', default='alpaca', help='Comma-separated providers (alpaca,polygon)')
    
    # Configuration options
    parser.add_argument('--config', help='Load configuration from JSON file')
    parser.add_argument('--batch-size', type=int, default=1000, help='Batch size for processing')
    parser.add_argument('--rate-limit-delay', type=float, default=0.1, help='Delay between API calls (seconds)')
    parser.add_argument('--max-retries', type=int, default=3, help='Maximum retries for failed requests')
    parser.add_argument('--no-skip-existing', action='store_true', help='Do not skip existing data')
    parser.add_argument('--no-validate', action='store_true', help='Skip data validation')
    
    # Status and monitoring
    parser.add_argument('--status', help='Show status of specific backfill ID')
    parser.add_argument('--list', action='store_true', help='List all active backfills')
    parser.add_argument('--monitor', help='Monitor progress of specific backfill ID')
    
    # Utility
    parser.add_argument('--example-config', action='store_true', help='Create example configuration file')
    
    args = parser.parse_args()
    
    # Handle utility commands
    if args.example_config:
        create_example_config()
        return
    
    # Handle status commands
    if args.status:
        asyncio.run(show_status(args.status))
        return
    
    if args.list:
        asyncio.run(list_backfills())
        return
    
    if args.monitor:
        asyncio.run(monitor_backfill(args.monitor))
        return
    
    # Handle backfill commands
    if args.config:
        config = load_config_from_file(args.config)
    else:
        # Build config from command line arguments
        if not args.symbols or not args.start_date or not args.end_date:
            print("Error: --symbols, --start-date, and --end-date are required (or use --config)")
            parser.print_help()
            sys.exit(1)
        
        symbols = parse_symbols(args.symbols)
        start_date = parse_date(args.start_date)
        end_date = parse_date(args.end_date)
        timeframes = parse_timeframes(args.timeframes)
        providers = parse_providers(args.providers)
        asset_type = AssetType(args.asset_type.upper())
        
        config = BackfillConfig(
            symbols=symbols,
            start_date=start_date,
            end_date=end_date,
            timeframes=timeframes,
            asset_type=asset_type,
            providers=providers,
            batch_size=args.batch_size,
            rate_limit_delay=args.rate_limit_delay,
            max_retries=args.max_retries,
            skip_existing=not args.no_skip_existing,
            validate_data=not args.no_validate
        )
    
    # Run backfill
    async def run_and_monitor():
        backfill_id = await run_backfill(config)
        await monitor_backfill(backfill_id)
    
    asyncio.run(run_and_monitor())


if __name__ == '__main__':
    main()