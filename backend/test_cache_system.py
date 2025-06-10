"""
Test script for the enhanced Redis caching system.

This script demonstrates and tests the various caching capabilities:
- Basic cache operations
- Different cache strategies
- Cache warming
- Performance monitoring
- Integration with existing services
"""

import asyncio
import json
import time
from datetime import datetime, timezone, timedelta
from typing import Dict, Any

# Import the cache components
from app.services.cache_service import (
    get_cache_service, cache_market_data, get_cached_market_data,
    cache_quality_metrics, get_cached_quality_metrics,
    cache_provider_response, get_cached_provider_response
)
from app.models.cache import (
    CacheKey, CacheNamespace, CacheTier, CacheStrategy
)
from app.core.config import settings


async def test_basic_cache_operations():
    """Test basic cache set/get operations."""
    print("=== Testing Basic Cache Operations ===")
    
    cache_service = get_cache_service()
    await cache_service.initialize()
    
    # Test string caching
    test_key = CacheKey(CacheNamespace.MARKET_DATA, ["TEST", "1m"], CacheTier.HOT)
    test_data = {"symbol": "TEST", "price": 100.50, "volume": 1000}
    
    # Set data
    set_result = await cache_service.set(test_key, test_data, ttl=60)
    print(f"Set result: {set_result.success}, time: {set_result.execution_time_ms:.2f}ms")
    
    # Get data
    get_result = await cache_service.get(test_key)
    print(f"Get result: {get_result.success}, from_cache: {get_result.from_cache}")
    print(f"Retrieved data: {get_result.value}")
    
    # Test cache miss
    miss_key = CacheKey(CacheNamespace.MARKET_DATA, ["NONEXISTENT"], CacheTier.WARM)
    miss_result = await cache_service.get(miss_key)
    print(f"Cache miss result: {miss_result.success}")
    
    print()


async def test_market_data_caching():
    """Test market data specific caching functions."""
    print("=== Testing Market Data Caching ===")
    
    symbols = ["AAPL", "GOOGL", "TSLA"]
    timeframes = ["1m", "5m", "15m"]
    
    for symbol in symbols:
        for timeframe in timeframes:
            # Create sample market data
            market_data = {
                "symbol": symbol,
                "timeframe": timeframe,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "open": 150.0,
                "high": 152.0,
                "low": 149.0,
                "close": 151.0,
                "volume": 10000
            }
            
            # Cache the data
            success = await cache_market_data(symbol, timeframe, market_data)
            print(f"Cached {symbol}:{timeframe} - Success: {success}")
    
    # Retrieve some cached data
    for symbol in symbols[:2]:  # Test first 2 symbols
        cached_data = await get_cached_market_data(symbol, "1m")
        if cached_data:
            print(f"Retrieved {symbol} data: {cached_data['close']}")
        else:
            print(f"No cached data for {symbol}")
    
    print()


async def test_quality_metrics_caching():
    """Test quality metrics caching."""
    print("=== Testing Quality Metrics Caching ===")
    
    symbols = ["AAPL", "GOOGL"]
    
    for symbol in symbols:
        # Create sample quality metrics
        quality_data = {
            "symbol": symbol,
            "overall_score": 0.85,
            "completeness": 0.95,
            "accuracy": 0.90,
            "timeliness": 0.80,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        
        # Cache quality metrics
        success = await cache_quality_metrics(symbol, "overall", quality_data)
        print(f"Cached quality metrics for {symbol} - Success: {success}")
    
    # Retrieve cached quality metrics
    for symbol in symbols:
        cached_metrics = await get_cached_quality_metrics(symbol, "overall")
        if cached_metrics:
            print(f"Retrieved {symbol} quality score: {cached_metrics['overall_score']}")
        else:
            print(f"No cached quality metrics for {symbol}")
    
    print()


async def test_provider_response_caching():
    """Test provider response caching."""
    print("=== Testing Provider Response Caching ===")
    
    # Simulate API responses
    providers = ["alpaca", "polygon"]
    endpoints = ["bars", "quotes"]
    
    for provider in providers:
        for endpoint in endpoints:
            # Sample API response
            api_response = {
                "provider": provider,
                "endpoint": endpoint,
                "data": [
                    {"symbol": "AAPL", "price": 150.0, "timestamp": "2023-01-01T10:00:00Z"},
                    {"symbol": "GOOGL", "price": 2800.0, "timestamp": "2023-01-01T10:00:00Z"}
                ],
                "status": "success",
                "request_time": datetime.now(timezone.utc).isoformat()
            }
            
            # Sample request parameters
            params = {"symbols": "AAPL,GOOGL", "timeframe": "1m", "limit": 100}
            
            # Cache the response
            success = await cache_provider_response(provider, endpoint, params, api_response)
            print(f"Cached {provider}:{endpoint} response - Success: {success}")
    
    # Retrieve cached responses
    for provider in providers:
        params = {"symbols": "AAPL,GOOGL", "timeframe": "1m", "limit": 100}
        cached_response = await get_cached_provider_response(provider, "bars", params)
        if cached_response:
            print(f"Retrieved {provider} response with {len(cached_response['data'])} records")
        else:
            print(f"No cached response for {provider}")
    
    print()


async def test_cache_warming():
    """Test cache warming functionality."""
    print("=== Testing Cache Warming ===")
    
    cache_service = get_cache_service()
    
    # Test warming specific symbols
    symbols = ["AAPL", "GOOGL", "MSFT"]
    timeframes = ["1m", "5m", "15m"]
    
    print(f"Warming cache for {len(symbols)} symbols...")
    start_time = time.time()
    
    results = await cache_service.warm_cache(symbols, timeframes)
    
    end_time = time.time()
    print(f"Cache warming completed in {end_time - start_time:.2f} seconds")
    print(f"Results: {results}")
    
    print()


async def test_cache_statistics():
    """Test cache statistics and monitoring."""
    print("=== Testing Cache Statistics ===")
    
    cache_service = get_cache_service()
    
    # Get current statistics
    stats = await cache_service.get_statistics()
    
    print("Cache Statistics:")
    for strategy_key, stat in stats.items():
        print(f"  {strategy_key}:")
        print(f"    Hits: {stat.hits}")
        print(f"    Misses: {stat.misses}")
        print(f"    Sets: {stat.sets}")
        print(f"    Hit Ratio: {stat.hit_ratio:.2%}")
    
    # Get health status
    health = await cache_service.get_health()
    print(f"\nCache Health:")
    print(f"  Redis Connected: {health.redis_connected}")
    print(f"  Memory Usage: {health.memory_usage_percent:.2f}%")
    print(f"  Connection Count: {health.connection_count}")
    print(f"  Error Count: {health.error_count}")
    
    print()


async def test_cache_invalidation():
    """Test cache invalidation patterns."""
    print("=== Testing Cache Invalidation ===")
    
    cache_service = get_cache_service()
    
    # First, cache some test data
    test_symbols = ["TEST1", "TEST2", "TEST3"]
    for symbol in test_symbols:
        test_data = {"symbol": symbol, "test": True}
        cache_key = CacheKey(CacheNamespace.MARKET_DATA, [symbol, "1m"], CacheTier.WARM)
        await cache_service.set(cache_key, test_data)
    
    print(f"Cached {len(test_symbols)} test symbols")
    
    # Invalidate using pattern
    pattern = "market:warm:TEST*"
    deleted_count = await cache_service.invalidate_pattern(pattern)
    print(f"Invalidated {deleted_count} keys matching pattern: {pattern}")
    
    # Verify invalidation
    for symbol in test_symbols:
        cache_key = CacheKey(CacheNamespace.MARKET_DATA, [symbol, "1m"], CacheTier.WARM)
        result = await cache_service.get(cache_key)
        print(f"  {symbol} cached: {result.success}")
    
    print()


async def test_performance_benchmark():
    """Run performance benchmarks."""
    print("=== Performance Benchmark ===")
    
    cache_service = get_cache_service()
    
    # Benchmark cache set operations
    num_operations = 1000
    test_data = {"benchmark": True, "data": list(range(100))}
    
    print(f"Benchmarking {num_operations} cache SET operations...")
    start_time = time.time()
    
    for i in range(num_operations):
        cache_key = CacheKey(CacheNamespace.MARKET_DATA, [f"BENCH{i}", "1m"], CacheTier.WARM)
        await cache_service.set(cache_key, test_data)
    
    set_time = time.time() - start_time
    print(f"SET operations: {set_time:.2f}s ({num_operations/set_time:.0f} ops/sec)")
    
    # Benchmark cache get operations
    print(f"Benchmarking {num_operations} cache GET operations...")
    start_time = time.time()
    
    hit_count = 0
    for i in range(num_operations):
        cache_key = CacheKey(CacheNamespace.MARKET_DATA, [f"BENCH{i}", "1m"], CacheTier.WARM)
        result = await cache_service.get(cache_key)
        if result.success:
            hit_count += 1
    
    get_time = time.time() - start_time
    print(f"GET operations: {get_time:.2f}s ({num_operations/get_time:.0f} ops/sec)")
    print(f"Hit ratio: {hit_count/num_operations:.2%}")
    
    print()


async def main():
    """Run all cache tests."""
    print("Enhanced Redis Caching System Test")
    print("=" * 50)
    print(f"Cache enabled: {settings.CACHE_ENABLED}")
    print(f"Cache warming enabled: {settings.CACHE_WARMING_ENABLED}")
    print(f"Statistics enabled: {settings.CACHE_STATISTICS_ENABLED}")
    print()
    
    try:
        # Run all tests
        await test_basic_cache_operations()
        await test_market_data_caching()
        await test_quality_metrics_caching()
        await test_provider_response_caching()
        await test_cache_warming()
        await test_cache_statistics()
        await test_cache_invalidation()
        await test_performance_benchmark()
        
        print("All tests completed successfully!")
        
    except Exception as e:
        print(f"Test failed with error: {e}")
        import traceback
        traceback.print_exc()


if __name__ == "__main__":
    asyncio.run(main())