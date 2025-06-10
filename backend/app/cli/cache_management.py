"""
Cache management CLI commands for monitoring, warming, and managing the Redis cache.
"""

import asyncio
import json
from datetime import datetime, timezone
from typing import List, Optional
import click
import structlog

from ..services.cache_service import get_cache_service, cache_service
from ..models.cache import CacheNamespace, CacheTier
from ..core.config import settings

logger = structlog.get_logger()


@click.group()
def cache():
    """Cache management commands."""
    pass


@cache.command()
@click.option('--symbols', '-s', multiple=True, help='Symbols to warm (e.g., AAPL, GOOGL)')
@click.option('--timeframes', '-t', multiple=True, default=['1m', '5m', '15m', '1h', '1d'], 
              help='Timeframes to warm')
@click.option('--all-popular', is_flag=True, help='Warm all popular symbols from config')
def warm(symbols: tuple, timeframes: tuple, all_popular: bool):
    """Warm cache for specified symbols and timeframes."""
    
    async def _warm():
        service = get_cache_service()
        await service.initialize()
        
        try:
            # Determine symbols to warm
            symbols_to_warm = list(symbols)
            if all_popular or not symbols_to_warm:
                symbols_to_warm.extend(settings.CACHE_WARMING_POPULAR_SYMBOLS)
            
            if not symbols_to_warm:
                click.echo("No symbols specified. Use --symbols or --all-popular")
                return
            
            # Remove duplicates while preserving order
            symbols_to_warm = list(dict.fromkeys(symbols_to_warm))
            timeframes_list = list(timeframes)
            
            click.echo(f"Warming cache for {len(symbols_to_warm)} symbols and {len(timeframes_list)} timeframes...")
            click.echo(f"Symbols: {', '.join(symbols_to_warm)}")
            click.echo(f"Timeframes: {', '.join(timeframes_list)}")
            
            # Perform cache warming
            results = await service.warm_cache(symbols_to_warm, timeframes_list)
            
            click.echo(f"\nCache warming completed:")
            click.echo(f"  Successful: {results['success']}")
            click.echo(f"  Failed: {results['failed']}")
            
        except Exception as e:
            click.echo(f"Error during cache warming: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_warm())


@cache.command()
def stats():
    """Show cache statistics."""
    
    async def _stats():
        service = get_cache_service()
        await service.initialize()
        
        try:
            statistics = await service.get_statistics()
            
            if not statistics:
                click.echo("No cache statistics available")
                return
            
            click.echo("Cache Statistics:")
            click.echo("=" * 80)
            
            total_hits = 0
            total_misses = 0
            total_sets = 0
            total_deletes = 0
            
            for strategy_key, stats in statistics.items():
                total_hits += stats.hits
                total_misses += stats.misses
                total_sets += stats.sets
                total_deletes += stats.deletes
                
                hit_ratio = stats.hit_ratio * 100 if stats.hit_ratio else 0
                
                click.echo(f"\n{strategy_key}:")
                click.echo(f"  Hits: {stats.hits:,}")
                click.echo(f"  Misses: {stats.misses:,}")
                click.echo(f"  Sets: {stats.sets:,}")
                click.echo(f"  Deletes: {stats.deletes:,}")
                click.echo(f"  Hit Ratio: {hit_ratio:.2f}%")
                click.echo(f"  Avg Access Time: {stats.avg_access_time_ms:.2f}ms")
            
            # Overall statistics
            total_requests = total_hits + total_misses
            overall_hit_ratio = (total_hits / total_requests * 100) if total_requests > 0 else 0
            
            click.echo(f"\nOverall Statistics:")
            click.echo(f"  Total Hits: {total_hits:,}")
            click.echo(f"  Total Misses: {total_misses:,}")
            click.echo(f"  Total Sets: {total_sets:,}")
            click.echo(f"  Total Deletes: {total_deletes:,}")
            click.echo(f"  Overall Hit Ratio: {overall_hit_ratio:.2f}%")
            
        except Exception as e:
            click.echo(f"Error getting cache statistics: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_stats())


@cache.command()
def health():
    """Check cache health status."""
    
    async def _health():
        service = get_cache_service()
        
        try:
            health_status = await service.get_health()
            
            click.echo("Cache Health Status:")
            click.echo("=" * 40)
            
            # Connection status
            status_color = "green" if health_status.redis_connected else "red"
            status_text = "Connected" if health_status.redis_connected else "Disconnected"
            click.echo(f"Redis Status: ", nl=False)
            click.secho(status_text, fg=status_color)
            
            click.echo(f"Memory Usage: {health_status.memory_usage_percent:.2f}%")
            click.echo(f"Connections: {health_status.connection_count}")
            click.echo(f"Uptime: {health_status.uptime_seconds} seconds")
            click.echo(f"Error Count: {health_status.error_count}")
            
            if health_status.last_error:
                click.echo(f"Last Error: {health_status.last_error}")
            
            click.echo(f"Checked At: {health_status.timestamp}")
            
            # Exit with error code if unhealthy
            if not health_status.redis_connected or health_status.error_count > 0:
                raise click.ClickException("Cache is not healthy")
            
        except Exception as e:
            click.echo(f"Error checking cache health: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_health())


@cache.command()
@click.option('--pattern', '-p', required=True, help='Key pattern to invalidate (e.g., market:*)')
@click.option('--confirm', is_flag=True, help='Skip confirmation prompt')
def invalidate(pattern: str, confirm: bool):
    """Invalidate cache keys matching a pattern."""
    
    if not confirm:
        click.confirm(f"Are you sure you want to invalidate all keys matching '{pattern}'?", abort=True)
    
    async def _invalidate():
        service = get_cache_service()
        await service.initialize()
        
        try:
            deleted_count = await service.invalidate_pattern(pattern)
            click.echo(f"Invalidated {deleted_count} keys matching pattern: {pattern}")
            
        except Exception as e:
            click.echo(f"Error invalidating cache pattern: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_invalidate())


@cache.command()
@click.option('--key', '-k', required=True, help='Cache key to inspect')
@click.option('--namespace', '-n', type=click.Choice([ns.value for ns in CacheNamespace]), 
              help='Cache namespace')
@click.option('--tier', '-t', type=click.Choice([t.value for t in CacheTier]), 
              default='warm', help='Cache tier')
def get(key: str, namespace: Optional[str], tier: str):
    """Get a value from cache."""
    
    async def _get():
        service = get_cache_service()
        await service.initialize()
        
        try:
            if namespace:
                from ..models.cache import CacheKey
                cache_key = CacheKey(
                    CacheNamespace(namespace), 
                    [key], 
                    CacheTier(tier)
                )
                result = await service.get(cache_key)
            else:
                # Try to get as raw key
                result = await service.redis.get(key)
                if result is not None:
                    click.echo(f"Raw value for key '{key}':")
                    click.echo(json.dumps(result, indent=2, default=str))
                else:
                    click.echo(f"Key '{key}' not found")
                return
            
            if result.success:
                click.echo(f"Value for key '{key}':")
                click.echo(json.dumps(result.value, indent=2, default=str))
                click.echo(f"\nFrom cache: {result.from_cache}")
                click.echo(f"Execution time: {result.execution_time_ms:.2f}ms")
            else:
                click.echo(f"Key '{key}' not found in cache")
                if result.error:
                    click.echo(f"Error: {result.error}")
            
        except Exception as e:
            click.echo(f"Error getting cache value: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_get())


@cache.command()
@click.option('--key', '-k', required=True, help='Cache key to set')
@click.option('--value', '-v', required=True, help='Value to set (JSON string)')
@click.option('--namespace', '-n', type=click.Choice([ns.value for ns in CacheNamespace]), 
              help='Cache namespace')
@click.option('--tier', '-t', type=click.Choice([t.value for t in CacheTier]), 
              default='warm', help='Cache tier')
@click.option('--ttl', type=int, help='TTL in seconds')
def set(key: str, value: str, namespace: Optional[str], tier: str, ttl: Optional[int]):
    """Set a value in cache."""
    
    async def _set():
        service = get_cache_service()
        await service.initialize()
        
        try:
            # Parse JSON value
            try:
                parsed_value = json.loads(value)
            except json.JSONDecodeError:
                # Use as string if not valid JSON
                parsed_value = value
            
            if namespace:
                from ..models.cache import CacheKey
                cache_key = CacheKey(
                    CacheNamespace(namespace), 
                    [key], 
                    CacheTier(tier)
                )
                result = await service.set(cache_key, parsed_value, ttl=ttl)
            else:
                # Set as raw key
                result = await service.redis.set(key, parsed_value, expire=ttl)
                if result:
                    click.echo(f"Set raw key '{key}' successfully")
                else:
                    click.echo(f"Failed to set raw key '{key}'")
                return
            
            if result.success:
                click.echo(f"Set key '{key}' successfully")
                click.echo(f"Execution time: {result.execution_time_ms:.2f}ms")
            else:
                click.echo(f"Failed to set key '{key}'")
                if result.error:
                    click.echo(f"Error: {result.error}")
            
        except Exception as e:
            click.echo(f"Error setting cache value: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_set())


@cache.command()
@click.option('--namespace', '-n', type=click.Choice([ns.value for ns in CacheNamespace]), 
              help='Filter by namespace')
def list_keys(namespace: Optional[str]):
    """List cache keys (use with caution in production)."""
    
    async def _list_keys():
        service = get_cache_service()
        await service.initialize()
        
        try:
            if namespace:
                pattern = f"{namespace}:*"
            else:
                pattern = "*"
            
            click.echo(f"Searching for keys matching pattern: {pattern}")
            keys = await service.redis.get_pattern_keys(pattern)
            
            if not keys:
                click.echo("No keys found")
                return
            
            click.echo(f"\nFound {len(keys)} keys:")
            for key in sorted(keys):
                click.echo(f"  {key}")
            
        except Exception as e:
            click.echo(f"Error listing cache keys: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_list_keys())


@cache.command()
def monitor():
    """Monitor cache statistics in real-time."""
    
    async def _monitor():
        service = get_cache_service()
        await service.initialize()
        
        click.echo("Monitoring cache statistics (Press Ctrl+C to stop)...")
        click.echo("=" * 80)
        
        try:
            last_stats = {}
            
            while True:
                current_stats = await service.get_statistics()
                
                # Clear screen (simple version)
                click.clear()
                click.echo(f"Cache Monitor - {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}")
                click.echo("=" * 80)
                
                for strategy_key, stats in current_stats.items():
                    # Calculate deltas from last measurement
                    last_stat = last_stats.get(strategy_key)
                    if last_stat:
                        hits_delta = stats.hits - last_stat.hits
                        misses_delta = stats.misses - last_stat.misses
                        sets_delta = stats.sets - last_stat.sets
                    else:
                        hits_delta = misses_delta = sets_delta = 0
                    
                    hit_ratio = stats.hit_ratio * 100 if stats.hit_ratio else 0
                    
                    click.echo(f"\n{strategy_key}:")
                    click.echo(f"  Hits: {stats.hits:,} (+{hits_delta})")
                    click.echo(f"  Misses: {stats.misses:,} (+{misses_delta})")
                    click.echo(f"  Sets: {stats.sets:,} (+{sets_delta})")
                    click.echo(f"  Hit Ratio: {hit_ratio:.2f}%")
                
                last_stats = current_stats.copy()
                
                # Wait 5 seconds before next update
                await asyncio.sleep(5)
                
        except KeyboardInterrupt:
            click.echo("\nMonitoring stopped.")
        except Exception as e:
            click.echo(f"Error during monitoring: {e}", err=True)
            raise click.ClickException(str(e))
    
    asyncio.run(_monitor())


if __name__ == '__main__':
    cache()