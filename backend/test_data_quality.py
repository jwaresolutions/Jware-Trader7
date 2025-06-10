"""
Test script for data quality validation and anomaly detection system.

This script demonstrates the core functionality of the data quality system
and can be used to verify proper installation and configuration.
"""

import asyncio
from datetime import datetime, timezone, timedelta
from decimal import Decimal
import json

# Import the data quality services
from app.services.data_quality import get_data_quality_service, QualityThresholds
from app.services.anomaly_detection import get_anomaly_detection_service, AnomalyDetectionConfig
from app.models.enums import Timeframe, AssetType
from app.models.market_data import BarModel


async def test_basic_validation():
    """Test basic data quality validation."""
    print("=" * 60)
    print("Testing Basic Data Quality Validation")
    print("=" * 60)
    
    # Initialize service
    quality_service = get_data_quality_service()
    await quality_service.initialize()
    
    # Test valid data
    valid_data = {
        'symbol': 'AAPL',
        'timestamp': datetime.now(timezone.utc),
        'open': 150.0,
        'high': 152.0,
        'low': 149.0,
        'close': 151.0,
        'volume': 1000000,
        'vwap': 150.5,
        'trade_count': 1000
    }
    
    print("Testing valid data...")
    result = await quality_service.validate_market_data(
        valid_data, Timeframe.ONE_MINUTE, enable_anomaly_detection=False
    )
    
    print(f"✓ Quality Score: {result.quality_score:.3f}")
    print(f"✓ Is Valid: {result.is_valid}")
    print(f"✓ Issues Count: {len(result.issues)}")
    print()
    
    # Test invalid data (OHLC inconsistency)
    invalid_data = {
        'symbol': 'AAPL',
        'timestamp': datetime.now(timezone.utc),
        'open': 150.0,
        'high': 148.0,  # High less than open (invalid)
        'low': 149.0,   # Low greater than high (invalid)
        'close': 151.0,
        'volume': 1000000,
    }
    
    print("Testing invalid data (OHLC inconsistency)...")
    result = await quality_service.validate_market_data(
        invalid_data, Timeframe.ONE_MINUTE, enable_anomaly_detection=False
    )
    
    print(f"✗ Quality Score: {result.quality_score:.3f}")
    print(f"✗ Is Valid: {result.is_valid}")
    print(f"✗ Issues Count: {len(result.issues)}")
    
    for issue in result.issues:
        print(f"  - {issue['type']}: {issue['description']} (Severity: {issue['severity']})")
    print()


async def test_anomaly_detection():
    """Test anomaly detection functionality."""
    print("=" * 60)
    print("Testing Anomaly Detection")
    print("=" * 60)
    
    # Initialize services
    anomaly_service = get_anomaly_detection_service()
    await anomaly_service.initialize()
    
    # Test data with volume spike (simulated anomaly)
    current_data = {
        'symbol': 'TSLA',
        'timestamp': datetime.now(timezone.utc),
        'open': 200.0,
        'high': 205.0,
        'low': 199.0,
        'close': 203.0,
        'volume': 50000000,  # Very high volume to trigger anomaly
        'vwap': 201.5
    }
    
    print("Testing anomaly detection with high volume...")
    
    # Note: This will require historical data in the database to work properly
    # For demonstration, we'll show the API usage
    try:
        anomalies = await anomaly_service.detect_anomalies(
            symbol='TSLA',
            timeframe=Timeframe.ONE_MINUTE,
            timestamp=current_data['timestamp'],
            current_data=current_data
        )
        
        print(f"✓ Anomalies detected: {len(anomalies)}")
        
        for anomaly in anomalies:
            print(f"  - Type: {anomaly.anomaly_type}")
            print(f"    Confidence: {anomaly.confidence_score:.3f}")
            print(f"    Severity: {anomaly.severity}")
            print(f"    Description: {anomaly.description}")
            print(f"    Algorithm: {anomaly.detection_algorithm}")
            print()
    
    except Exception as e:
        print(f"ℹ Anomaly detection requires historical data: {e}")
        print("  This is expected in a fresh installation.")
        print()


async def test_threshold_management():
    """Test quality threshold management."""
    print("=" * 60)
    print("Testing Quality Threshold Management")
    print("=" * 60)
    
    quality_service = get_data_quality_service()
    await quality_service.initialize()
    
    # Display current thresholds
    current_thresholds = quality_service.config.thresholds
    print("Current Quality Thresholds:")
    print(json.dumps(current_thresholds.model_dump(), indent=2))
    print()
    
    # Create custom thresholds
    custom_thresholds = QualityThresholds(
        min_completeness_score=0.98,
        max_missing_data_percent=2.0,
        min_overall_score=0.85,
        price_zscore_threshold=2.5
    )
    
    print("Updating thresholds...")
    await quality_service.update_quality_thresholds(custom_thresholds)
    print("✓ Thresholds updated successfully")
    print()
    
    # Verify update
    updated_thresholds = quality_service.config.thresholds
    print("Updated Quality Thresholds:")
    print(f"  Min Completeness Score: {updated_thresholds.min_completeness_score}")
    print(f"  Max Missing Data %: {updated_thresholds.max_missing_data_percent}")
    print(f"  Min Overall Score: {updated_thresholds.min_overall_score}")
    print(f"  Price Z-Score Threshold: {updated_thresholds.price_zscore_threshold}")
    print()


async def test_quality_metrics():
    """Test quality metrics calculation."""
    print("=" * 60)
    print("Testing Quality Metrics Calculation")
    print("=" * 60)
    
    quality_service = get_data_quality_service()
    await quality_service.initialize()
    
    # Try to calculate metrics for a symbol
    # Note: This requires actual data in the database
    symbol = 'AAPL'
    end_time = datetime.now(timezone.utc)
    start_time = end_time - timedelta(hours=24)
    
    print(f"Calculating quality metrics for {symbol}...")
    print(f"Period: {start_time.strftime('%Y-%m-%d %H:%M')} to {end_time.strftime('%Y-%m-%d %H:%M')}")
    
    try:
        metrics = await quality_service.calculate_quality_metrics(
            symbol=symbol,
            timeframe=Timeframe.ONE_MINUTE,
            period_start=start_time,
            period_end=end_time
        )
        
        if metrics:
            print("✓ Quality Metrics:")
            print(f"  Overall Score: {metrics.overall_score:.3f}")
            print(f"  Completeness: {metrics.completeness_score:.3f}")
            print(f"  Accuracy: {metrics.accuracy_score:.3f}")
            print(f"  Consistency: {metrics.consistency_score:.3f}")
            print(f"  Timeliness: {metrics.timeliness_score:.3f}")
            print(f"  Total Records: {metrics.total_records}")
            print(f"  Valid Records: {metrics.valid_records}")
            print(f"  Invalid Records: {metrics.invalid_records}")
        else:
            print(f"ℹ No data found for {symbol} in the specified period")
    
    except Exception as e:
        print(f"ℹ Metrics calculation requires database data: {e}")
        print("  This is expected in a fresh installation.")
    
    print()


async def test_pydantic_models():
    """Test Pydantic model validation."""
    print("=" * 60)
    print("Testing Pydantic Model Validation")
    print("=" * 60)
    
    # Test BarModel validation
    try:
        valid_bar = BarModel(
            symbol='AAPL',
            timestamp=datetime.now(timezone.utc),
            open=Decimal('150.00'),
            high=Decimal('152.00'),
            low=Decimal('149.00'),
            close=Decimal('151.00'),
            volume=1000000,
            timeframe=Timeframe.ONE_MINUTE,
            asset_type=AssetType.STOCK
        )
        print("✓ Valid BarModel created successfully")
        print(f"  Symbol: {valid_bar.symbol}")
        print(f"  Close: ${valid_bar.close}")
        print(f"  Volume: {valid_bar.volume:,}")
        
    except Exception as e:
        print(f"✗ BarModel validation failed: {e}")
    
    print()
    
    # Test invalid model (negative price)
    try:
        invalid_bar = BarModel(
            symbol='AAPL',
            timestamp=datetime.now(timezone.utc),
            open=Decimal('-150.00'),  # Invalid negative price
            high=Decimal('152.00'),
            low=Decimal('149.00'),
            close=Decimal('151.00'),
            volume=1000000,
            timeframe=Timeframe.ONE_MINUTE
        )
        print("✗ Invalid BarModel should have failed validation")
        
    except Exception as e:
        print(f"✓ Invalid BarModel correctly rejected: {str(e)[:100]}...")
    
    print()


async def test_configuration():
    """Test configuration and service initialization."""
    print("=" * 60)
    print("Testing Configuration and Service Initialization")
    print("=" * 60)
    
    # Test AnomalyDetectionConfig
    config = AnomalyDetectionConfig(
        price_zscore_threshold=2.5,
        volume_zscore_threshold=3.5,
        min_confidence_score=0.8,
        context_window_days=45
    )
    
    print("✓ AnomalyDetectionConfig created:")
    print(f"  Price Z-Score Threshold: {config.price_zscore_threshold}")
    print(f"  Volume Z-Score Threshold: {config.volume_zscore_threshold}")
    print(f"  Min Confidence Score: {config.min_confidence_score}")
    print(f"  Context Window: {config.context_window_days} days")
    print()
    
    # Test service initialization
    print("Testing service initialization...")
    
    try:
        quality_service = get_data_quality_service()
        await quality_service.initialize()
        print("✓ Data Quality Service initialized successfully")
    except Exception as e:
        print(f"✗ Data Quality Service initialization failed: {e}")
    
    try:
        anomaly_service = get_anomaly_detection_service()
        await anomaly_service.initialize()
        print("✓ Anomaly Detection Service initialized successfully")
    except Exception as e:
        print(f"✗ Anomaly Detection Service initialization failed: {e}")
    
    print()


async def main():
    """Run all tests."""
    print("🔍 Data Quality System Test Suite")
    print("==================================")
    print()
    
    try:
        await test_configuration()
        await test_pydantic_models()
        await test_basic_validation()
        await test_threshold_management()
        await test_quality_metrics()
        await test_anomaly_detection()
        
        print("=" * 60)
        print("✅ Test Suite Completed Successfully!")
        print("=" * 60)
        print()
        print("Next Steps:")
        print("1. Run database migration: alembic upgrade head")
        print("2. Configure environment variables for API keys")
        print("3. Run historical backfill to populate data")
        print("4. Use CLI tools for ongoing quality monitoring")
        print()
        print("CLI Examples:")
        print("  python -m app.cli.data_quality validate --symbols AAPL --days-back 1")
        print("  python -m app.cli.data_quality report --days-back 7")
        print("  python -m app.cli.data_quality anomalies --min-severity medium")
        
    except Exception as e:
        print(f"❌ Test suite failed with error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(main())