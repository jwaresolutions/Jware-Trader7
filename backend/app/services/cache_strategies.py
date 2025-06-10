"""
Cache strategies implementation for different caching patterns.

Provides implementations for:
- LRU (Least Recently Used)
- TTL (Time To Live)
- Write-through caching
- Write-behind caching
- Read-through caching
"""

import asyncio
import json
import gzip
import time
from abc import ABC, abstractmethod
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Callable, Awaitable, Union
import structlog

from ..models.cache import (
    CacheStrategy, CacheTier, CacheKey, CacheEntry, CachePolicy,
    CacheOperationResult, CacheStatistics
)
from ..core.redis import get_redis, RedisManager
from ..core.config import settings

logger = structlog.get_logger()


class CacheStrategyBase(ABC):
    """Base class for cache strategies."""
    
    def __init__(self, redis_manager: RedisManager, policy: CachePolicy):
        self.redis = redis_manager
        self.policy = policy
        self.stats = CacheStatistics()
    
    @abstractmethod
    async def get(self, key: str) -> CacheOperationResult:
        """Get value from cache."""
        pass
    
    @abstractmethod
    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> CacheOperationResult:
        """Set value in cache."""
        pass
    
    @abstractmethod
    async def delete(self, key: str) -> CacheOperationResult:
        """Delete value from cache."""
        pass
    
    def _compress_data(self, data: str) -> bytes:
        """Compress data if enabled and above threshold."""
        if (self.policy.compression_enabled and 
            len(data.encode()) >= self.policy.compression_threshold):
            return gzip.compress(data.encode())
        return data.encode()
    
    def _decompress_data(self, data: Union[str, bytes]) -> str:
        """Decompress data if it was compressed."""
        if isinstance(data, bytes):
            try:
                return gzip.decompress(data).decode()
            except (gzip.BadGzipFile, UnicodeDecodeError):
                # Not compressed or invalid compression
                return data.decode()
        return data
    
    def _serialize_value(self, value: Any) -> str:
        """Serialize value for storage."""
        if isinstance(value, (dict, list)):
            return json.dumps(value, default=str)
        return str(value)
    
    def _deserialize_value(self, value: str) -> Any:
        """Deserialize value from storage."""
        try:
            return json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return value


class TTLCacheStrategy(CacheStrategyBase):
    """Time-to-Live cache strategy with automatic expiration."""
    
    async def get(self, key: str) -> CacheOperationResult:
        """Get value with TTL checking."""
        start_time = time.time()
        
        try:
            # Get value and TTL info
            value = await self.redis.get(key)
            
            if value is None:
                self.stats.misses += 1
                return CacheOperationResult(
                    success=False,
                    value=None,
                    from_cache=False,
                    execution_time_ms=(time.time() - start_time) * 1000
                )
            
            # Decompress and deserialize
            decompressed = self._decompress_data(value)
            deserialized = self._deserialize_value(decompressed)
            
            self.stats.hits += 1
            return CacheOperationResult(
                success=True,
                value=deserialized,
                from_cache=True,
                execution_time_ms=(time.time() - start_time) * 1000
            )
            
        except Exception as e:
            logger.error(f"TTL cache get error for key {key}: {e}")
            self.stats.misses += 1
            return CacheOperationResult(
                success=False,
                error=str(e),
                execution_time_ms=(time.time() - start_time) * 1000
            )
    
    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> CacheOperationResult:
        """Set value with TTL."""
        start_time = time.time()
        
        try:
            # Use provided TTL or policy default
            effective_ttl = ttl or self.policy.ttl
            
            # Serialize and compress
            serialized = self._serialize_value(value)
            compressed = self._compress_data(serialized)
            
            # Store with TTL
            success = await self.redis.set(key, compressed, expire=effective_ttl)
            
            if success:
                self.stats.sets += 1
            
            return CacheOperationResult(
                success=success,
                execution_time_ms=(time.time() - start_time) * 1000
            )
            
        except Exception as e:
            logger.error(f"TTL cache set error for key {key}: {e}")
            return CacheOperationResult(
                success=False,
                error=str(e),
                execution_time_ms=(time.time() - start_time) * 1000
            )
    
    async def delete(self, key: str) -> CacheOperationResult:
        """Delete value from cache."""
        start_time = time.time()
        
        try:
            success = await self.redis.delete(key)
            
            if success:
                self.stats.deletes += 1
            
            return CacheOperationResult(
                success=success,
                execution_time_ms=(time.time() - start_time) * 1000
            )
            
        except Exception as e:
            logger.error(f"TTL cache delete error for key {key}: {e}")
            return CacheOperationResult(
                success=False,
                error=str(e),
                execution_time_ms=(time.time() - start_time) * 1000
            )


class LRUCacheStrategy(CacheStrategyBase):
    """Least Recently Used cache strategy."""
    
    def __init__(self, redis_manager: RedisManager, policy: CachePolicy):
        super().__init__(redis_manager, policy)
        self.access_key_prefix = f"lru:access:"
        self.size_key = f"lru:size:{policy.tier.value}"
    
    async def get(self, key: str) -> CacheOperationResult:
        """Get value and update access time."""
        result = await super().get(key)
        
        if result.success:
            # Update access time for LRU tracking
            await self._update_access_time(key)
        
        return result
    
    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> CacheOperationResult:
        """Set value with LRU eviction if needed."""
        # Check if we need to evict
        if self.policy.max_size:
            await self._enforce_size_limit()
        
        # Set the value
        result = await super().set(key, value, ttl)
        
        if result.success:
            # Track access time
            await self._update_access_time(key)
            # Update size counter
            await self.redis.increment(self.size_key)
        
        return result
    
    async def delete(self, key: str) -> CacheOperationResult:
        """Delete value and cleanup LRU tracking."""
        result = await super().delete(key)
        
        if result.success:
            # Remove access tracking
            await self.redis.delete(f"{self.access_key_prefix}{key}")
            # Update size counter
            await self.redis.increment(self.size_key, -1)
        
        return result
    
    async def _update_access_time(self, key: str) -> None:
        """Update access time for LRU tracking."""
        try:
            access_key = f"{self.access_key_prefix}{key}"
            await self.redis.set(access_key, int(time.time()), expire=self.policy.ttl + 300)
        except Exception as e:
            logger.warning(f"Failed to update LRU access time for {key}: {e}")
    
    async def _enforce_size_limit(self) -> None:
        """Enforce maximum cache size by evicting LRU items."""
        try:
            current_size = await self.redis.get(self.size_key) or 0
            max_size = self.policy.max_size or 1000  # Default max size
            
            if int(current_size) >= max_size:
                # Get all access keys and find oldest
                pattern = f"{self.access_key_prefix}*"
                access_keys = await self.redis.get_pattern_keys(pattern)
                
                if access_keys:
                    # Get access times and sort
                    access_times = {}
                    for access_key in access_keys:
                        timestamp = await self.redis.get(access_key)
                        if timestamp:
                            original_key = access_key.replace(self.access_key_prefix, "")
                            access_times[original_key] = int(timestamp)
                    
                    # Sort by access time (oldest first)
                    sorted_keys = sorted(access_times.items(), key=lambda x: x[1])
                    
                    # Evict oldest items
                    evict_count = max(1, int(max_size * 0.1))  # Evict 10%
                    for key, _ in sorted_keys[:evict_count]:
                        await self.delete(key)
                        self.stats.evictions += 1
                        
        except Exception as e:
            logger.error(f"Failed to enforce LRU size limit: {e}")


class WriteThroughCacheStrategy(CacheStrategyBase):
    """Write-through cache strategy that writes to both cache and backing store."""
    
    def __init__(self, redis_manager: RedisManager, policy: CachePolicy,
                 write_function: Callable[[str, Any], Awaitable[bool]]):
        super().__init__(redis_manager, policy)
        self.write_function = write_function
    
    async def get(self, key: str) -> CacheOperationResult:
        """Get value from cache."""
        return await TTLCacheStrategy.get(TTLCacheStrategy(self.redis, self.policy), key)
    
    async def delete(self, key: str) -> CacheOperationResult:
        """Delete value from cache."""
        return await TTLCacheStrategy.delete(TTLCacheStrategy(self.redis, self.policy), key)
    
    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> CacheOperationResult:
        """Set value in both cache and backing store."""
        start_time = time.time()
        
        try:
            # Write to backing store first
            store_success = await self.write_function(key, value)
            
            if not store_success:
                return CacheOperationResult(
                    success=False,
                    error="Failed to write to backing store",
                    execution_time_ms=(time.time() - start_time) * 1000
                )
            
            # Write to cache
            cache_result = await super().set(key, value, ttl)
            
            return CacheOperationResult(
                success=cache_result.success,
                error=cache_result.error,
                execution_time_ms=(time.time() - start_time) * 1000
            )
            
        except Exception as e:
            logger.error(f"Write-through cache error for key {key}: {e}")
            return CacheOperationResult(
                success=False,
                error=str(e),
                execution_time_ms=(time.time() - start_time) * 1000
            )


class WriteBehindCacheStrategy(CacheStrategyBase):
    """Write-behind cache strategy that writes to cache immediately and backing store asynchronously."""
    
    def __init__(self, redis_manager: RedisManager, policy: CachePolicy,
                 write_function: Callable[[str, Any], Awaitable[bool]],
                 write_delay: int = 5):
        super().__init__(redis_manager, policy)
        self.write_function = write_function
        self.write_delay = write_delay
        self.pending_writes: Dict[str, Any] = {}
        self.write_task = None
    
    async def get(self, key: str) -> CacheOperationResult:
        """Get value from cache."""
        return await TTLCacheStrategy.get(TTLCacheStrategy(self.redis, self.policy), key)
    
    async def delete(self, key: str) -> CacheOperationResult:
        """Delete value from cache."""
        return await TTLCacheStrategy.delete(TTLCacheStrategy(self.redis, self.policy), key)
    
    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> CacheOperationResult:
        """Set value in cache and queue for backing store write."""
        # Write to cache immediately
        cache_result = await super().set(key, value, ttl)
        
        if cache_result.success:
            # Queue for backing store write
            self.pending_writes[key] = value
            
            # Start write task if not running
            if self.write_task is None or self.write_task.done():
                self.write_task = asyncio.create_task(self._process_pending_writes())
        
        return cache_result
    
    async def _process_pending_writes(self) -> None:
        """Process pending writes to backing store."""
        while self.pending_writes:
            await asyncio.sleep(self.write_delay)
            
            # Get current pending writes
            writes_to_process = dict(self.pending_writes)
            self.pending_writes.clear()
            
            # Write to backing store
            for key, value in writes_to_process.items():
                try:
                    await self.write_function(key, value)
                except Exception as e:
                    logger.error(f"Write-behind backing store write failed for {key}: {e}")
                    # Could implement retry logic here


class ReadThroughCacheStrategy(CacheStrategyBase):
    """Read-through cache strategy that loads from backing store on cache miss."""
    
    def __init__(self, redis_manager: RedisManager, policy: CachePolicy,
                 read_function: Callable[[str], Awaitable[Any]]):
        super().__init__(redis_manager, policy)
        self.read_function = read_function
    
    async def set(self, key: str, value: Any, ttl: Optional[int] = None) -> CacheOperationResult:
        """Set value in cache."""
        return await TTLCacheStrategy.set(TTLCacheStrategy(self.redis, self.policy), key, value, ttl)
    
    async def delete(self, key: str) -> CacheOperationResult:
        """Delete value from cache."""
        return await TTLCacheStrategy.delete(TTLCacheStrategy(self.redis, self.policy), key)
    
    async def get(self, key: str) -> CacheOperationResult:
        """Get value from cache, loading from backing store on miss."""
        # Try cache first
        cache_result = await super().get(key)
        
        if cache_result.success:
            return cache_result
        
        # Cache miss - load from backing store
        start_time = time.time()
        try:
            value = await self.read_function(key)
            
            if value is not None:
                # Store in cache for future requests
                await self.set(key, value)
                
                return CacheOperationResult(
                    success=True,
                    value=value,
                    from_cache=False,
                    execution_time_ms=(time.time() - start_time) * 1000
                )
            
            return CacheOperationResult(
                success=False,
                value=None,
                execution_time_ms=(time.time() - start_time) * 1000
            )
            
        except Exception as e:
            logger.error(f"Read-through backing store read failed for {key}: {e}")
            return CacheOperationResult(
                success=False,
                error=str(e),
                execution_time_ms=(time.time() - start_time) * 1000
            )


class CacheStrategyFactory:
    """Factory for creating cache strategy instances."""
    
    @staticmethod
    def create_strategy(
        strategy_type: CacheStrategy,
        redis_manager: RedisManager,
        policy: CachePolicy,
        **kwargs
    ) -> CacheStrategyBase:
        """Create a cache strategy instance."""
        
        if strategy_type == CacheStrategy.TTL:
            return TTLCacheStrategy(redis_manager, policy)
        
        elif strategy_type == CacheStrategy.LRU:
            return LRUCacheStrategy(redis_manager, policy)
        
        elif strategy_type == CacheStrategy.WRITE_THROUGH:
            write_function = kwargs.get('write_function')
            if not write_function:
                raise ValueError("write_function required for write-through strategy")
            return WriteThroughCacheStrategy(redis_manager, policy, write_function)
        
        elif strategy_type == CacheStrategy.WRITE_BEHIND:
            write_function = kwargs.get('write_function')
            if not write_function:
                raise ValueError("write_function required for write-behind strategy")
            write_delay = kwargs.get('write_delay', 5)
            return WriteBehindCacheStrategy(redis_manager, policy, write_function, write_delay)
        
        elif strategy_type == CacheStrategy.READ_THROUGH:
            read_function = kwargs.get('read_function')
            if not read_function:
                raise ValueError("read_function required for read-through strategy")
            return ReadThroughCacheStrategy(redis_manager, policy, read_function)
        
        else:
            raise ValueError(f"Unknown cache strategy: {strategy_type}")