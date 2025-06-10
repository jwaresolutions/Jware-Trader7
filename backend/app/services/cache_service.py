"""
Enhanced Redis cache service for market data, quality metrics, and frequently accessed information.

This service provides:
- Intelligent cache management with multiple strategies
- Data tiering (hot/warm/cold)
- Cache warming for popular symbols
- Performance monitoring and statistics
- Integration with existing services
"""

import asyncio
import hashlib
import time
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Union, Callable, Awaitable
import structlog

from ..models.cache import (
    CacheStrategy, CacheTier, CacheKey, CacheEntry, CachePolicy,
    CacheOperationResult, CacheStatistics, CacheWarmingRule,
    CacheHealth, CacheNamespace, DEFAULT_CACHE_POLICIES
)
from ..core.redis import redis_manager, RedisManager
from ..core.config import settings
from .cache_strategies import CacheStrategyFactory, CacheStrategyBase

logger = structlog.get_logger()


class CacheService:
    """Enhanced cache service with intelligent caching strategies."""
    
    def __init__(self, redis_manager_instance: Optional[RedisManager] = None):
        from ..core.redis import redis_manager as default_redis_manager
        self.redis = redis_manager_instance or default_redis_manager
        self.strategies: Dict[str, CacheStrategyBase] = {}
        self.policies: Dict[CacheNamespace, Dict[CacheTier, CachePolicy]] = DEFAULT_CACHE_POLICIES.copy()
        self.statistics: Dict[str, CacheStatistics] = {}
        self.warming_rules: Dict[str, CacheWarmingRule] = {}
        self.warming_task: Optional[asyncio.Task] = None
        self.monitoring_task: Optional[asyncio.Task] = None
        self.initialized = False
    
    async def initialize(self) -> None:
        """Initialize the cache service."""
        if self.initialized:
            return
        
        try:
            # Test Redis connection
            if not await self.redis.health_check():
                raise RuntimeError("Redis health check failed")
            
            # Initialize default strategies
            await self._initialize_strategies()
            
            # Setup cache warming if enabled
            if settings.CACHE_WARMING_ENABLED:
                await self._setup_cache_warming()
            
            # Start monitoring if statistics are enabled
            if settings.CACHE_STATISTICS_ENABLED:
                await self._start_monitoring()
            
            self.initialized = True
            logger.info("Cache service initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize cache service: {e}")
            raise
    
    async def _initialize_strategies(self) -> None:
        """Initialize cache strategies for different namespaces and tiers."""
        for namespace, tier_policies in self.policies.items():
            for tier, policy in tier_policies.items():
                strategy_key = f"{namespace.value}:{tier.value}"
                
                strategy = CacheStrategyFactory.create_strategy(
                    strategy_type=policy.strategy,
                    redis_manager=self.redis,
                    policy=policy
                )
                
                self.strategies[strategy_key] = strategy
                self.statistics[strategy_key] = CacheStatistics()
                
                logger.debug(f"Initialized {policy.strategy.value} strategy for {strategy_key}")
    
    async def get(
        self,
        key: Union[str, CacheKey],
        namespace: Optional[CacheNamespace] = None,
        tier: CacheTier = CacheTier.WARM
    ) -> CacheOperationResult:
        """
        Get value from cache.
        
        Args:
            key: Cache key (string or CacheKey object)
            namespace: Cache namespace (required if key is string)
            tier: Cache tier
            
        Returns:
            Cache operation result
        """
        if not self.initialized:
            await self.initialize()
        
        # Convert to CacheKey if needed
        if isinstance(key, str):
            if not namespace:
                raise ValueError("namespace required when key is string")
            cache_key = CacheKey(namespace, [key], tier)
        else:
            cache_key = key
        
        strategy = self._get_strategy(cache_key.namespace, cache_key.tier)
        if not strategy:
            return CacheOperationResult(
                success=False,
                error=f"No strategy found for {cache_key.namespace.value}:{cache_key.tier.value}"
            )
        
        # Get from cache
        result = await strategy.get(str(cache_key))
        
        # Update statistics
        stats_key = f"{cache_key.namespace.value}:{cache_key.tier.value}"
        if stats_key in self.statistics:
            if result.success:
                self.statistics[stats_key].hits += 1
            else:
                self.statistics[stats_key].misses += 1
        
        return result
    
    async def set(
        self,
        key: Union[str, CacheKey],
        value: Any,
        namespace: Optional[CacheNamespace] = None,
        tier: CacheTier = CacheTier.WARM,
        ttl: Optional[int] = None
    ) -> CacheOperationResult:
        """
        Set value in cache.
        
        Args:
            key: Cache key (string or CacheKey object)
            value: Value to cache
            namespace: Cache namespace (required if key is string)
            tier: Cache tier
            ttl: Optional TTL override
            
        Returns:
            Cache operation result
        """
        if not self.initialized:
            await self.initialize()
        
        # Convert to CacheKey if needed
        if isinstance(key, str):
            if not namespace:
                raise ValueError("namespace required when key is string")
            cache_key = CacheKey(namespace, [key], tier)
        else:
            cache_key = key
        
        strategy = self._get_strategy(cache_key.namespace, cache_key.tier)
        if not strategy:
            return CacheOperationResult(
                success=False,
                error=f"No strategy found for {cache_key.namespace.value}:{cache_key.tier.value}"
            )
        
        # Set in cache
        result = await strategy.set(str(cache_key), value, ttl)
        
        # Update statistics
        stats_key = f"{cache_key.namespace.value}:{cache_key.tier.value}"
        if stats_key in self.statistics:
            if result.success:
                self.statistics[stats_key].sets += 1
        
        return result
    
    async def delete(
        self,
        key: Union[str, CacheKey],
        namespace: Optional[CacheNamespace] = None,
        tier: CacheTier = CacheTier.WARM
    ) -> CacheOperationResult:
        """
        Delete value from cache.
        
        Args:
            key: Cache key (string or CacheKey object)
            namespace: Cache namespace (required if key is string)
            tier: Cache tier
            
        Returns:
            Cache operation result
        """
        if not self.initialized:
            await self.initialize()
        
        # Convert to CacheKey if needed
        if isinstance(key, str):
            if not namespace:
                raise ValueError("namespace required when key is string")
            cache_key = CacheKey(namespace, [key], tier)
        else:
            cache_key = key
        
        strategy = self._get_strategy(cache_key.namespace, cache_key.tier)
        if not strategy:
            return CacheOperationResult(
                success=False,
                error=f"No strategy found for {cache_key.namespace.value}:{cache_key.tier.value}"
            )
        
        # Delete from cache
        result = await strategy.delete(str(cache_key))
        
        # Update statistics
        stats_key = f"{cache_key.namespace.value}:{cache_key.tier.value}"
        if stats_key in self.statistics:
            if result.success:
                self.statistics[stats_key].deletes += 1
        
        return result
    
    async def invalidate_pattern(self, pattern: str) -> int:
        """
        Invalidate all keys matching a pattern.
        
        Args:
            pattern: Key pattern (e.g., "market:*")
            
        Returns:
            Number of keys deleted
        """
        if not self.initialized:
            await self.initialize()
        
        try:
            keys = await self.redis.get_pattern_keys(pattern)
            deleted_count = 0
            
            for key in keys:
                if await self.redis.delete(key):
                    deleted_count += 1
            
            logger.info(f"Invalidated {deleted_count} keys matching pattern: {pattern}")
            return deleted_count
            
        except Exception as e:
            logger.error(f"Failed to invalidate pattern {pattern}: {e}")
            return 0
    
    async def warm_cache(self, symbols: List[str], timeframes: Optional[List[str]] = None) -> Dict[str, int]:
        """
        Warm cache for specific symbols and timeframes.
        
        Args:
            symbols: List of symbols to warm
            timeframes: List of timeframes (defaults to common ones)
            
        Returns:
            Dictionary with warming results
        """
        if not self.initialized:
            await self.initialize()
        
        if timeframes is None:
            timeframes = ["1m", "5m", "15m", "1h", "1d"]
        
        results = {"success": 0, "failed": 0}
        
        for symbol in symbols:
            for timeframe in timeframes:
                try:
                    # Create cache key for market data
                    cache_key = CacheKey.market_data(symbol, timeframe, CacheTier.HOT)
                    
                    # Check if already cached
                    existing = await self.get(cache_key)
                    if existing.success:
                        continue
                    
                    # Simulate warming with placeholder data (in real implementation,
                    # you'd fetch from your data source)
                    warming_data = {
                        "symbol": symbol,
                        "timeframe": timeframe,
                        "warmed_at": datetime.now(timezone.utc).isoformat(),
                        "type": "cache_warming"
                    }
                    
                    result = await self.set(cache_key, warming_data, ttl=settings.CACHE_TTL_MARKET_DATA)
                    
                    if result.success:
                        results["success"] += 1
                    else:
                        results["failed"] += 1
                        
                except Exception as e:
                    logger.warning(f"Failed to warm cache for {symbol}:{timeframe}: {e}")
                    results["failed"] += 1
        
        logger.info(f"Cache warming completed: {results}")
        return results
    
    async def get_statistics(self) -> Dict[str, CacheStatistics]:
        """Get cache statistics for all strategies."""
        if not self.initialized:
            await self.initialize()
        
        # Update hit ratios
        for stats in self.statistics.values():
            stats.calculate_hit_ratio()
        
        return self.statistics.copy()
    
    async def get_health(self) -> CacheHealth:
        """Get cache health status."""
        health = CacheHealth()
        
        try:
            # Check Redis connection
            health.redis_connected = await self.redis.health_check()
            
            # Get Redis info (simplified - in real implementation you'd get actual Redis stats)
            health.memory_usage_percent = 0.0  # Would get from Redis INFO
            health.connection_count = 1  # Would get from Redis INFO
            health.uptime_seconds = int(time.time())  # Would calculate from Redis start time
            
        except Exception as e:
            health.last_error = str(e)
            health.error_count += 1
            logger.error(f"Cache health check failed: {e}")
        
        return health
    
    def _get_strategy(self, namespace: CacheNamespace, tier: CacheTier) -> Optional[CacheStrategyBase]:
        """Get strategy for namespace and tier."""
        strategy_key = f"{namespace.value}:{tier.value}"
        return self.strategies.get(strategy_key)
    
    async def _setup_cache_warming(self) -> None:
        """Setup cache warming rules and start warming task."""
        # Create default warming rule for popular symbols
        popular_symbols_rule = CacheWarmingRule(
            name="popular_symbols",
            namespace=CacheNamespace.MARKET_DATA,
            symbols=settings.CACHE_WARMING_POPULAR_SYMBOLS,
            timeframes=["1m", "5m", "15m", "1h", "1d"],
            interval_minutes=settings.CACHE_WARMING_INTERVAL_MINUTES
        )
        
        self.warming_rules["popular_symbols"] = popular_symbols_rule
        
        # Start warming task
        if self.warming_task is None or self.warming_task.done():
            self.warming_task = asyncio.create_task(self._warming_loop())
    
    async def _warming_loop(self) -> None:
        """Background task for cache warming."""
        while True:
            try:
                for rule_name, rule in self.warming_rules.items():
                    if not rule.enabled:
                        continue
                    
                    # Check if it's time to run this rule
                    now = datetime.now(timezone.utc)
                    if rule.last_run:
                        time_since_last = now - rule.last_run
                        if time_since_last.total_seconds() < rule.interval_minutes * 60:
                            continue
                    
                    # Run warming for this rule
                    logger.info(f"Running cache warming rule: {rule_name}")
                    await self.warm_cache(rule.symbols, rule.timeframes)
                    rule.last_run = now
                
                # Sleep until next check
                await asyncio.sleep(60)  # Check every minute
                
            except Exception as e:
                logger.error(f"Error in cache warming loop: {e}")
                await asyncio.sleep(60)  # Continue after error
    
    async def _start_monitoring(self) -> None:
        """Start cache monitoring task."""
        if self.monitoring_task is None or self.monitoring_task.done():
            self.monitoring_task = asyncio.create_task(self._monitoring_loop())
    
    async def _monitoring_loop(self) -> None:
        """Background task for cache monitoring."""
        while True:
            try:
                # Update statistics
                stats = await self.get_statistics()
                
                # Check for low hit ratios
                for strategy_key, stat in stats.items():
                    if stat.hit_ratio < settings.CACHE_HIT_RATIO_THRESHOLD:
                        logger.warning(
                            f"Low cache hit ratio for {strategy_key}: {stat.hit_ratio:.2%}"
                        )
                
                # Log general stats
                total_hits = sum(s.hits for s in stats.values())
                total_misses = sum(s.misses for s in stats.values())
                overall_hit_ratio = total_hits / (total_hits + total_misses) if (total_hits + total_misses) > 0 else 0
                
                logger.info(f"Cache overall hit ratio: {overall_hit_ratio:.2%}")
                
                await asyncio.sleep(300)  # Monitor every 5 minutes
                
            except Exception as e:
                logger.error(f"Error in cache monitoring loop: {e}")
                await asyncio.sleep(300)  # Continue after error
    
    async def shutdown(self) -> None:
        """Shutdown the cache service."""
        logger.info("Shutting down cache service...")
        
        # Cancel background tasks
        if self.warming_task and not self.warming_task.done():
            self.warming_task.cancel()
            try:
                await self.warming_task
            except asyncio.CancelledError:
                pass
        
        if self.monitoring_task and not self.monitoring_task.done():
            self.monitoring_task.cancel()
            try:
                await self.monitoring_task
            except asyncio.CancelledError:
                pass
        
        self.initialized = False
        logger.info("Cache service shutdown complete")


# Global cache service instance
cache_service = CacheService()


def get_cache_service() -> CacheService:
    """Get the global cache service instance."""
    return cache_service


# Convenience functions for common operations
async def cache_market_data(symbol: str, timeframe: str, data: Any, tier: CacheTier = CacheTier.HOT) -> bool:
    """Cache market data for a symbol and timeframe."""
    cache_key = CacheKey.market_data(symbol, timeframe, tier)
    result = await cache_service.set(cache_key, data, ttl=settings.CACHE_TTL_MARKET_DATA)
    return result.success


async def get_cached_market_data(symbol: str, timeframe: str, tier: CacheTier = CacheTier.HOT) -> Optional[Any]:
    """Get cached market data for a symbol and timeframe."""
    cache_key = CacheKey.market_data(symbol, timeframe, tier)
    result = await cache_service.get(cache_key)
    return result.value if result.success else None


async def cache_quality_metrics(symbol: str, metric_type: str, data: Any) -> bool:
    """Cache quality metrics for a symbol."""
    cache_key = CacheKey.quality_metrics(symbol, metric_type)
    result = await cache_service.set(cache_key, data, ttl=settings.CACHE_TTL_QUALITY_METRICS)
    return result.success


async def get_cached_quality_metrics(symbol: str, metric_type: str) -> Optional[Any]:
    """Get cached quality metrics for a symbol."""
    cache_key = CacheKey.quality_metrics(symbol, metric_type)
    result = await cache_service.get(cache_key)
    return result.value if result.success else None


async def cache_provider_response(provider: str, endpoint: str, params: Dict[str, Any], data: Any) -> bool:
    """Cache provider API response."""
    # Create a hash of parameters for the cache key
    params_str = str(sorted(params.items()))
    params_hash = hashlib.md5(params_str.encode()).hexdigest()[:8]
    
    cache_key = CacheKey.provider_response(provider, endpoint, params_hash)
    result = await cache_service.set(cache_key, data, ttl=settings.CACHE_TTL_PROVIDER_RESPONSES)
    return result.success


async def get_cached_provider_response(provider: str, endpoint: str, params: Dict[str, Any]) -> Optional[Any]:
    """Get cached provider API response."""
    # Create the same hash of parameters
    params_str = str(sorted(params.items()))
    params_hash = hashlib.md5(params_str.encode()).hexdigest()[:8]
    
    cache_key = CacheKey.provider_response(provider, endpoint, params_hash)
    result = await cache_service.get(cache_key)
    return result.value if result.success else None