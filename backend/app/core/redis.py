"""
Redis configuration and connection management.
"""

import redis.asyncio as redis
import json
from typing import Any, Optional, Union
import structlog

from app.core.config import settings

logger = structlog.get_logger()

# Global Redis connection
redis_client: Optional[redis.Redis] = None


async def init_redis() -> None:
    """Initialize Redis connection."""
    global redis_client
    
    try:
        redis_client = redis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_keepalive=True,
            socket_keepalive_options={},
            health_check_interval=30,
        )
        
        # Test connection
        await redis_client.ping()
        logger.info("Redis connection established")
        
    except Exception as e:
        logger.error(f"Failed to initialize Redis: {e}")
        raise


async def close_redis() -> None:
    """Close Redis connection."""
    global redis_client
    
    if redis_client:
        try:
            await redis_client.close()
            logger.info("Redis connection closed")
        except Exception as e:
            logger.error(f"Error closing Redis connection: {e}")


def get_redis() -> redis.Redis:
    """Get Redis client instance."""
    global redis_client
    
    if redis_client is None:
        raise RuntimeError("Redis not initialized. Call init_redis() first.")
    
    return redis_client


class RedisManager:
    """Redis manager for handling common Redis operations."""
    
    def __init__(self):
        self.client = None
    
    @property
    def redis(self) -> redis.Redis:
        """Get Redis client."""
        if self.client is None:
            self.client = get_redis()
        return self.client
    
    async def set(
        self, 
        key: str, 
        value: Any, 
        expire: Optional[int] = None
    ) -> bool:
        """Set a value in Redis with optional expiration."""
        try:
            if isinstance(value, (dict, list)):
                value = json.dumps(value)
            
            result = await self.redis.set(key, value, ex=expire)
            return result
        except Exception as e:
            logger.error(f"Redis SET failed for key {key}: {e}")
            return False
    
    async def get(self, key: str) -> Optional[Any]:
        """Get a value from Redis."""
        try:
            value = await self.redis.get(key)
            if value is None:
                return None
            
            # Try to parse as JSON
            try:
                return json.loads(value)
            except (json.JSONDecodeError, TypeError):
                return value
                
        except Exception as e:
            logger.error(f"Redis GET failed for key {key}: {e}")
            return None
    
    async def delete(self, key: str) -> bool:
        """Delete a key from Redis."""
        try:
            result = await self.redis.delete(key)
            return result > 0
        except Exception as e:
            logger.error(f"Redis DELETE failed for key {key}: {e}")
            return False
    
    async def exists(self, key: str) -> bool:
        """Check if a key exists in Redis."""
        try:
            result = await self.redis.exists(key)
            return result > 0
        except Exception as e:
            logger.error(f"Redis EXISTS failed for key {key}: {e}")
            return False
    
    async def expire(self, key: str, seconds: int) -> bool:
        """Set expiration time for a key."""
        try:
            result = await self.redis.expire(key, seconds)
            return result
        except Exception as e:
            logger.error(f"Redis EXPIRE failed for key {key}: {e}")
            return False
    
    async def increment(self, key: str, amount: int = 1) -> Optional[int]:
        """Increment a counter in Redis."""
        try:
            result = await self.redis.incrby(key, amount)
            return result
        except Exception as e:
            logger.error(f"Redis INCR failed for key {key}: {e}")
            return None
    
    async def set_hash(self, key: str, mapping: dict) -> bool:
        """Set multiple fields in a Redis hash."""
        try:
            # Convert values to strings, handling JSON serialization
            str_mapping = {}
            for field, value in mapping.items():
                if isinstance(value, (dict, list)):
                    str_mapping[field] = json.dumps(value)
                else:
                    str_mapping[field] = str(value)
            
            result = await self.redis.hset(key, mapping=str_mapping)
            return result
        except Exception as e:
            logger.error(f"Redis HSET failed for key {key}: {e}")
            return False
    
    async def get_hash(self, key: str) -> Optional[dict]:
        """Get all fields from a Redis hash."""
        try:
            result = await self.redis.hgetall(key)
            if not result:
                return None
            
            # Try to parse JSON values
            parsed_result = {}
            for field, value in result.items():
                try:
                    parsed_result[field] = json.loads(value)
                except (json.JSONDecodeError, TypeError):
                    parsed_result[field] = value
            
            return parsed_result
        except Exception as e:
            logger.error(f"Redis HGETALL failed for key {key}: {e}")
            return None
    
    async def publish(self, channel: str, message: Any) -> bool:
        """Publish a message to a Redis channel."""
        try:
            if isinstance(message, (dict, list)):
                message = json.dumps(message)
            
            result = await self.redis.publish(channel, message)
            return result > 0
        except Exception as e:
            logger.error(f"Redis PUBLISH failed for channel {channel}: {e}")
            return False
    
    async def get_pattern_keys(self, pattern: str) -> list[str]:
        """Get all keys matching a pattern."""
        try:
            keys = await self.redis.keys(pattern)
            return keys
        except Exception as e:
            logger.error(f"Redis KEYS failed for pattern {pattern}: {e}")
            return []
    
    async def health_check(self) -> bool:
        """Check if Redis is healthy."""
        try:
            await self.redis.ping()
            return True
        except Exception as e:
            logger.error(f"Redis health check failed: {e}")
            return False


# Global Redis manager instance
redis_manager = RedisManager()


class EnhancedRedisManager(RedisManager):
    """Enhanced Redis manager with clustering and advanced features."""
    
    def __init__(self):
        super().__init__()
        self.cluster_client = None
        self.sentinel_client = None
    
    async def initialize_cluster(self):
        """Initialize Redis cluster if enabled."""
        if not settings.REDIS_CLUSTER_ENABLED:
            return
        
        try:
            import redis.asyncio as redis
            from redis.asyncio.cluster import RedisCluster
            
            startup_nodes = [
                {"host": node.split(':')[0], "port": int(node.split(':')[1])}
                for node in settings.REDIS_CLUSTER_NODES
            ]
            
            self.cluster_client = RedisCluster(
                startup_nodes=startup_nodes,
                decode_responses=True,
                socket_keepalive=True,
                socket_keepalive_options={},
                max_connections=settings.CACHE_MAX_CONNECTIONS
            )
            
            await self.cluster_client.ping()
            logger.info("Redis cluster initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize Redis cluster: {e}")
            raise
    
    async def get_memory_usage(self) -> dict:
        """Get Redis memory usage statistics."""
        try:
            info = await self.redis.info('memory')
            
            return {
                "used_memory": info.get("used_memory", 0),
                "used_memory_human": info.get("used_memory_human", "0B"),
                "used_memory_rss": info.get("used_memory_rss", 0),
                "used_memory_peak": info.get("used_memory_peak", 0),
                "maxmemory": info.get("maxmemory", 0)
            }
        except Exception as e:
            logger.error(f"Failed to get memory usage: {e}")
            return {}


# Enhanced Redis manager instance
enhanced_redis_manager = EnhancedRedisManager()


class CacheKeys:
    """Constants for Redis cache keys."""
    
    # Market data
    LATEST_PRICE = "market:latest:{symbol}"
    MARKET_DATA = "market:data:{symbol}:{timeframe}"
    MARKET_STATUS = "market:status"
    
    # Strategies
    STRATEGY = "strategy:{strategy_id}"
    ACTIVE_STRATEGIES = "strategies:active"
    
    # Backtests
    BACKTEST_RESULT = "backtest:{backtest_id}"
    BACKTEST_PROGRESS = "backtest:progress:{backtest_id}"
    
    # User sessions
    USER_SESSION = "session:{token}"
    
    # Rate limiting
    RATE_LIMIT = "rate_limit:{user_id}:{endpoint}"
    
    # WebSocket subscriptions
    WS_SUBSCRIPTIONS = "ws:subscriptions:{client_id}"
    
    # Indicators cache
    INDICATOR_DATA = "indicator:{symbol}:{indicator}:{timeframe}"