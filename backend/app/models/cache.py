"""
Cache-related models and data structures for Redis caching strategy.
"""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Union
from enum import Enum
import json


class CacheStrategy(str, Enum):
    """Cache strategy types."""
    LRU = "lru"  # Least Recently Used
    TTL = "ttl"  # Time To Live
    WRITE_THROUGH = "write_through"  # Write to cache and DB simultaneously
    WRITE_BEHIND = "write_behind"  # Write to cache first, DB later
    READ_THROUGH = "read_through"  # Load from DB if cache miss


class CacheTier(str, Enum):
    """Data tier classifications for caching."""
    HOT = "hot"    # Frequently accessed, keep in memory
    WARM = "warm"  # Moderately accessed, shorter TTL
    COLD = "cold"  # Rarely accessed, longer TTL or no cache


class CacheNamespace(str, Enum):
    """Cache key namespaces for organization."""
    MARKET_DATA = "market"
    QUALITY_METRICS = "quality"
    PROVIDER_RESPONSES = "provider"
    USER_DATA = "user"
    BACKFILL_PROGRESS = "backfill"
    SYSTEM_CONFIG = "config"
    ANALYTICS = "analytics"
    ALERTS = "alerts"


@dataclass
class CacheKey:
    """Structured cache key with namespace and components."""
    namespace: CacheNamespace
    components: List[str]
    tier: CacheTier = CacheTier.WARM
    
    def __str__(self) -> str:
        """Generate the full cache key string."""
        key_parts = [self.namespace.value, self.tier.value] + self.components
        return ":".join(str(part) for part in key_parts)
    
    @classmethod
    def market_data(cls, symbol: str, timeframe: str, tier: CacheTier = CacheTier.HOT) -> "CacheKey":
        """Create market data cache key."""
        return cls(CacheNamespace.MARKET_DATA, [symbol, timeframe], tier)
    
    @classmethod
    def quality_metrics(cls, symbol: str, metric_type: str, tier: CacheTier = CacheTier.WARM) -> "CacheKey":
        """Create quality metrics cache key."""
        return cls(CacheNamespace.QUALITY_METRICS, [symbol, metric_type], tier)
    
    @classmethod
    def provider_response(cls, provider: str, endpoint: str, params_hash: str, tier: CacheTier = CacheTier.WARM) -> "CacheKey":
        """Create provider response cache key."""
        return cls(CacheNamespace.PROVIDER_RESPONSES, [provider, endpoint, params_hash], tier)
    
    @classmethod
    def backfill_progress(cls, backfill_id: str, tier: CacheTier = CacheTier.HOT) -> "CacheKey":
        """Create backfill progress cache key."""
        return cls(CacheNamespace.BACKFILL_PROGRESS, [backfill_id], tier)


@dataclass
class CacheEntry:
    """Represents a cache entry with metadata."""
    key: str
    value: Any
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    accessed_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    access_count: int = 0
    ttl: Optional[int] = None
    compressed: bool = False
    tier: CacheTier = CacheTier.WARM
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for serialization."""
        return {
            "key": self.key,
            "value": self.value,
            "created_at": self.created_at.isoformat(),
            "accessed_at": self.accessed_at.isoformat(),
            "access_count": self.access_count,
            "ttl": self.ttl,
            "compressed": self.compressed,
            "tier": self.tier.value
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "CacheEntry":
        """Create from dictionary."""
        return cls(
            key=data["key"],
            value=data["value"],
            created_at=datetime.fromisoformat(data["created_at"]),
            accessed_at=datetime.fromisoformat(data["accessed_at"]),
            access_count=data["access_count"],
            ttl=data.get("ttl"),
            compressed=data.get("compressed", False),
            tier=CacheTier(data.get("tier", CacheTier.WARM.value))
        )


@dataclass
class CacheStatistics:
    """Cache performance statistics."""
    hits: int = 0
    misses: int = 0
    sets: int = 0
    deletes: int = 0
    evictions: int = 0
    memory_usage: int = 0  # bytes
    key_count: int = 0
    avg_access_time_ms: float = 0.0
    hit_ratio: float = 0.0
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    
    def calculate_hit_ratio(self) -> float:
        """Calculate cache hit ratio."""
        total_requests = self.hits + self.misses
        if total_requests == 0:
            return 0.0
        self.hit_ratio = self.hits / total_requests
        return self.hit_ratio
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary."""
        return {
            "hits": self.hits,
            "misses": self.misses,
            "sets": self.sets,
            "deletes": self.deletes,
            "evictions": self.evictions,
            "memory_usage": self.memory_usage,
            "key_count": self.key_count,
            "avg_access_time_ms": self.avg_access_time_ms,
            "hit_ratio": self.hit_ratio,
            "timestamp": self.timestamp.isoformat()
        }


@dataclass
class CachePolicy:
    """Cache policy configuration."""
    strategy: CacheStrategy
    tier: CacheTier
    ttl: int  # seconds
    max_size: Optional[int] = None  # max entries for this policy
    eviction_policy: str = "lru"  # lru, lfu, fifo
    compression_enabled: bool = False
    compression_threshold: int = 1024  # bytes
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary."""
        return {
            "strategy": self.strategy.value,
            "tier": self.tier.value,
            "ttl": self.ttl,
            "max_size": self.max_size,
            "eviction_policy": self.eviction_policy,
            "compression_enabled": self.compression_enabled,
            "compression_threshold": self.compression_threshold
        }


@dataclass
class CacheWarmingRule:
    """Rule for cache warming operations."""
    name: str
    namespace: CacheNamespace
    symbols: List[str]
    timeframes: List[str]
    priority: int = 1  # 1 = highest priority
    interval_minutes: int = 15
    enabled: bool = True
    last_run: Optional[datetime] = None
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary."""
        return {
            "name": self.name,
            "namespace": self.namespace.value,
            "symbols": self.symbols,
            "timeframes": self.timeframes,
            "priority": self.priority,
            "interval_minutes": self.interval_minutes,
            "enabled": self.enabled,
            "last_run": self.last_run.isoformat() if self.last_run else None
        }


@dataclass
class CacheHealth:
    """Cache health status information."""
    redis_connected: bool = False
    memory_usage_percent: float = 0.0
    connection_count: int = 0
    last_error: Optional[str] = None
    error_count: int = 0
    uptime_seconds: int = 0
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary."""
        return {
            "redis_connected": self.redis_connected,
            "memory_usage_percent": self.memory_usage_percent,
            "connection_count": self.connection_count,
            "last_error": self.last_error,
            "error_count": self.error_count,
            "uptime_seconds": self.uptime_seconds,
            "timestamp": self.timestamp.isoformat()
        }


class CacheOperationResult:
    """Result of a cache operation."""
    
    def __init__(self, success: bool, value: Any = None, error: Optional[str] = None,
                 from_cache: bool = False, execution_time_ms: float = 0.0):
        self.success = success
        self.value = value
        self.error = error
        self.from_cache = from_cache
        self.execution_time_ms = execution_time_ms
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary."""
        return {
            "success": self.success,
            "value": self.value,
            "error": self.error,
            "from_cache": self.from_cache,
            "execution_time_ms": self.execution_time_ms
        }


# Default cache policies for different data types
DEFAULT_CACHE_POLICIES = {
    CacheNamespace.MARKET_DATA: {
        CacheTier.HOT: CachePolicy(
            strategy=CacheStrategy.TTL,
            tier=CacheTier.HOT,
            ttl=30,  # 30 seconds for real-time data
            compression_enabled=True
        ),
        CacheTier.WARM: CachePolicy(
            strategy=CacheStrategy.TTL,
            tier=CacheTier.WARM,
            ttl=300,  # 5 minutes for recent data
            compression_enabled=True
        ),
        CacheTier.COLD: CachePolicy(
            strategy=CacheStrategy.TTL,
            tier=CacheTier.COLD,
            ttl=3600,  # 1 hour for historical data
            compression_enabled=True
        )
    },
    CacheNamespace.QUALITY_METRICS: {
        CacheTier.HOT: CachePolicy(
            strategy=CacheStrategy.TTL,
            tier=CacheTier.HOT,
            ttl=300,  # 5 minutes
            compression_enabled=False
        ),
        CacheTier.WARM: CachePolicy(
            strategy=CacheStrategy.TTL,
            tier=CacheTier.WARM,
            ttl=900,  # 15 minutes
            compression_enabled=False
        )
    },
    CacheNamespace.PROVIDER_RESPONSES: {
        CacheTier.WARM: CachePolicy(
            strategy=CacheStrategy.TTL,
            tier=CacheTier.WARM,
            ttl=120,  # 2 minutes
            compression_enabled=True
        )
    }
}