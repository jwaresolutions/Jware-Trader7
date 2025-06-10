#!/usr/bin/env python3
"""
Simple test script for the historical data backfill system.

This script runs basic tests to ensure the backfill system is working correctly.
"""

import asyncio
import sys
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

# Add the backend directory to Python path
backend_dir = Path(__file__).parent
sys.path.insert(0, str(backend_dir))

from app.core.database import init_db
from app.models.enums import AssetType, Timeframe
from app.services.historical_backfill import (
    HistoricalBackfillService, BackfillConfig, ProviderType
)


async def test_backfill_configuration():
    """Test backfill configuration creation."""
    print("Testing backfill configuration...")
    
    # Test basic configuration
    config = BackfillConfig(
        symbols=['AAPL'],
        start_date=datetime(2024, 1, 1, tzinfo=timezone.utc),
        end_date=datetime(2024, 1, 2, tzinfo=timezone.utc),
        timeframes=[Timeframe.ONE_DAY],
        asset_type=AssetType.STOCK,
        providers=[ProviderType.POLYGON]
    )
    
    assert config.symbols == ['AAPL']
    assert config.asset_type == AssetType.STOCK
    assert len(config.timeframes) == 1
    assert config.timeframes[0] == Timeframe.ONE_DAY
    
    print("✓ Configuration test passed")


async def test_backfill_service_initialization():
    """Test backfill service initialization."""
    print("Testing backfill service initialization...")
    
    service = HistoricalBackfillService()
    assert len(service.active_backfills) == 0
    assert len(service.provider_instances) == 0
    
    print("✓ Service initialization test passed")


async def test_progress_tracking():
    """Test progress tracking functionality."""
    print("Testing progress tracking...")
    
    from app.services.historical_backfill import BackfillProgress, BackfillStatus
    
    progress = BackfillProgress(
        total_symbols=5,
        total_timeframes=3,
        total_records=1000
    )
    
    # Test initial state
    assert progress.symbol_progress_percent == 0.0
    assert progress.record_progress_percent == 0.0
    assert progress.status == BackfillStatus.PENDING
    
    # Test progress updates
    progress.completed_symbols = 2
    progress.processed_records = 500
    
    assert progress.symbol_progress_percent == 40.0
    assert progress.record_progress_percent == 50.0
    
    print("✓ Progress tracking test passed")


async def test_data_validation():
    """Test data validation functionality."""
    print("Testing data validation...")
    
    from app.services.data_provider_base import Bar
    from decimal import Decimal
    
    service = HistoricalBackfillService()
    
    # Valid bar
    valid_bar = Bar(
        symbol='AAPL',
        timestamp=datetime.now(timezone.utc),
        open=Decimal('150.00'),
        high=Decimal('152.00'),
        low=Decimal('149.00'),
        close=Decimal('151.00'),
        volume=1000000,
        timeframe=Timeframe.ONE_DAY
    )
    
    assert service._validate_bar(valid_bar) == True
    
    # Invalid bar (high < low)
    invalid_bar = Bar(
        symbol='AAPL',
        timestamp=datetime.now(timezone.utc),
        open=Decimal('150.00'),
        high=Decimal('149.00'),  # High less than low
        low=Decimal('151.00'),
        close=Decimal('150.50'),
        volume=1000000,
        timeframe=Timeframe.ONE_DAY
    )
    
    assert service._validate_bar(invalid_bar) == False
    
    print("✓ Data validation test passed")


async def test_database_connection():
    """Test database connection."""
    print("Testing database connection...")
    
    try:
        await init_db()
        print("✓ Database connection test passed")
    except Exception as e:
        print(f"✗ Database connection test failed: {e}")
        return False
    
    return True


async def run_integration_test():
    """Run a small integration test with mock data."""
    print("Running integration test...")
    
    # Check if API keys are available
    polygon_key = os.getenv('POLYGON_API_KEY')
    alpaca_key = os.getenv('ALPACA_API_KEY')
    alpaca_secret = os.getenv('ALPACA_SECRET_KEY')
    
    if not (polygon_key or (alpaca_key and alpaca_secret)):
        print("⚠ Skipping integration test - no API keys configured")
        print("  Set POLYGON_API_KEY or (ALPACA_API_KEY + ALPACA_SECRET_KEY) to run integration test")
        return True
    
    try:
        service = HistoricalBackfillService()
        
        # Initialize providers
        provider_configs = {}
        if polygon_key:
            provider_configs[ProviderType.POLYGON] = {'api_key': polygon_key}
        if alpaca_key and alpaca_secret:
            provider_configs[ProviderType.ALPACA] = {
                'api_key': alpaca_key,
                'secret_key': alpaca_secret,
                'paper': True
            }
        
        await service.initialize_providers(provider_configs)
        
        # Create a small test configuration (just 2 days of daily data)
        config = BackfillConfig(
            symbols=['AAPL'],
            start_date=datetime.now(timezone.utc) - timedelta(days=10),
            end_date=datetime.now(timezone.utc) - timedelta(days=8),
            timeframes=[Timeframe.ONE_DAY],
            asset_type=AssetType.STOCK,
            providers=list(provider_configs.keys())
        )
        
        # Start backfill
        backfill_id = await service.start_backfill(config)
        print(f"Started integration test backfill: {backfill_id}")
        
        # Wait a bit and check progress
        await asyncio.sleep(5)
        progress = await service.get_backfill_progress(backfill_id)
        
        if progress:
            print(f"Integration test progress: {progress.record_progress_percent:.1f}%")
            print("✓ Integration test passed")
        else:
            print("✗ Integration test failed - no progress found")
            return False
        
    except Exception as e:
        print(f"✗ Integration test failed: {e}")
        return False
    
    return True


async def main():
    """Run all tests."""
    print("="*60)
    print("HISTORICAL DATA BACKFILL SYSTEM TESTS")
    print("="*60)
    
    tests = [
        test_backfill_configuration,
        test_backfill_service_initialization,
        test_progress_tracking,
        test_data_validation,
        test_database_connection,
        run_integration_test,
    ]
    
    passed = 0
    failed = 0
    
    for test in tests:
        try:
            result = await test()
            if result is False:
                failed += 1
            else:
                passed += 1
        except Exception as e:
            print(f"✗ {test.__name__} failed with exception: {e}")
            failed += 1
        print()
    
    print("="*60)
    print(f"TEST RESULTS: {passed} passed, {failed} failed")
    print("="*60)
    
    if failed > 0:
        print("Some tests failed. Check the output above for details.")
        sys.exit(1)
    else:
        print("All tests passed! The backfill system is working correctly.")


if __name__ == '__main__':
    asyncio.run(main())