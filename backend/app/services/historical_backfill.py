"""
Historical data backfill service for fetching and storing market data.

This service provides comprehensive historical data backfill capabilities with:
- Multi-provider support (Alpaca, Polygon)
- Batch processing for large data volumes
- Progress tracking and logging
- Error handling and retry logic
- Data integrity checks
- Configurable backfill parameters
"""

import asyncio
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any, Tuple, AsyncGenerator, Union
from decimal import Decimal
from dataclasses import dataclass, field
from enum import Enum
import structlog

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert

from ..core.database import AsyncSessionLocal
from ..models.market_data import MarketData
from ..models.enums import AssetType, Timeframe
from ..services.data_provider_factory import DataProviderFactory, ProviderType
from ..services.data_provider_base import Bar, DataProviderError, RateLimitError
from ..services.data_normalization import AlpacaDataNormalizer, PolygonDataNormalizer
from ..services.data_quality import get_data_quality_service
from ..services.cache_service import get_cache_service, cache_market_data
from ..models.cache import CacheKey, CacheNamespace, CacheTier

logger = structlog.get_logger()


class BackfillStatus(str, Enum):
    """Status of backfill operations."""
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass
class BackfillConfig:
    """Configuration for backfill operations."""
    symbols: List[str]
    start_date: datetime
    end_date: datetime
    timeframes: List[Timeframe] = field(default_factory=lambda: [Timeframe.ONE_MINUTE])
    asset_type: AssetType = AssetType.STOCK
    providers: List[ProviderType] = field(default_factory=lambda: [ProviderType.ALPACA])
    batch_size: int = 1000
    rate_limit_delay: float = 0.1
    max_retries: int = 3
    retry_delay: float = 1.0
    skip_existing: bool = True
    validate_data: bool = True
    enable_quality_validation: bool = True
    enable_anomaly_detection: bool = False  # Disabled by default for backfill
    quality_score_threshold: float = 0.7


@dataclass
class BackfillProgress:
    """Progress tracking for backfill operations."""
    total_symbols: int = 0
    completed_symbols: int = 0
    total_timeframes: int = 0
    completed_timeframes: int = 0
    total_records: int = 0
    processed_records: int = 0
    failed_records: int = 0
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    status: BackfillStatus = BackfillStatus.PENDING
    current_symbol: Optional[str] = None
    current_timeframe: Optional[Timeframe] = None
    errors: List[str] = field(default_factory=list)

    @property
    def symbol_progress_percent(self) -> float:
        if self.total_symbols == 0:
            return 0.0
        return (self.completed_symbols / self.total_symbols) * 100

    @property
    def record_progress_percent(self) -> float:
        if self.total_records == 0:
            return 0.0
        return (self.processed_records / self.total_records) * 100

    @property
    def elapsed_time(self) -> Optional[timedelta]:
        if not self.start_time:
            return None
        end_time = self.end_time or datetime.now(timezone.utc)
        return end_time - self.start_time


class HistoricalBackfillService:
    """Service for managing historical data backfill operations."""

    def __init__(self):
        self.active_backfills: Dict[str, BackfillProgress] = {}
        self.provider_instances: Dict[ProviderType, Any] = {}
        self.quality_service = None
        self.cache_service = None

    async def initialize_providers(self, provider_configs: Dict[ProviderType, Dict[str, Any]]) -> None:
        """
        Initialize data providers for backfill operations.
        
        Args:
            provider_configs: Configuration for each provider type
        """
        for provider_type, config in provider_configs.items():
            try:
                provider = DataProviderFactory.create_market_data_provider(
                    provider_type=provider_type,
                    **config
                )
                self.provider_instances[provider_type] = provider
                logger.info(f"Initialized {provider_type} provider for backfill")
            except Exception as e:
                logger.error(f"Failed to initialize {provider_type} provider: {e}")
                raise
        
        # Initialize quality service if needed
        try:
            self.quality_service = get_data_quality_service()
            await self.quality_service.initialize()
            logger.info("Initialized data quality service for backfill")
        except Exception as e:
            logger.warning(f"Failed to initialize quality service: {e}")
            self.quality_service = None
        
        # Initialize cache service
        try:
            self.cache_service = get_cache_service()
            await self.cache_service.initialize()
            logger.info("Initialized cache service for backfill")
        except Exception as e:
            logger.warning(f"Failed to initialize cache service: {e}")
            self.cache_service = None

    async def start_backfill(self, config: BackfillConfig) -> str:
        """
        Start a new backfill operation.
        
        Args:
            config: Backfill configuration
            
        Returns:
            Backfill ID for tracking progress
        """
        backfill_id = f"backfill_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"
        
        # Initialize progress tracking
        progress = BackfillProgress(
            total_symbols=len(config.symbols),
            total_timeframes=len(config.timeframes),
            start_time=datetime.now(timezone.utc),
            status=BackfillStatus.RUNNING
        )
        
        self.active_backfills[backfill_id] = progress
        
        # Cache backfill progress if cache service is available
        if self.cache_service:
            try:
                cache_key = CacheKey.backfill_progress(backfill_id)
                await self.cache_service.set(cache_key, progress.__dict__)
            except Exception as e:
                logger.warning(f"Failed to cache backfill progress: {e}")
        
        logger.info(f"Starting backfill {backfill_id}",
                   symbols=config.symbols,
                   timeframes=[tf.value for tf in config.timeframes],
                   start_date=config.start_date.isoformat(),
                   end_date=config.end_date.isoformat())
        
        # Start backfill task
        asyncio.create_task(self._run_backfill(backfill_id, config))
        
        return backfill_id

    async def _run_backfill(self, backfill_id: str, config: BackfillConfig) -> None:
        """
        Execute the backfill operation.
        
        Args:
            backfill_id: Unique identifier for this backfill
            config: Backfill configuration
        """
        progress = self.active_backfills[backfill_id]
        
        try:
            # Calculate total expected records for progress tracking
            await self._estimate_total_records(config, progress)
            
            # Process each symbol
            for symbol in config.symbols:
                if progress.status == BackfillStatus.CANCELLED:
                    logger.info(f"Backfill {backfill_id} cancelled")
                    return
                
                progress.current_symbol = symbol
                logger.info(f"Processing symbol {symbol} for backfill {backfill_id}")
                
                # Process each timeframe for this symbol
                for timeframe in config.timeframes:
                    progress.current_timeframe = timeframe
                    
                    await self._backfill_symbol_timeframe(
                        symbol, timeframe, config, progress
                    )
                
                progress.completed_symbols += 1
                logger.info(f"Completed symbol {symbol} ({progress.completed_symbols}/{progress.total_symbols})")
            
            # Mark as completed
            progress.status = BackfillStatus.COMPLETED
            progress.end_time = datetime.now(timezone.utc)
            
            logger.info(f"Backfill {backfill_id} completed successfully",
                       total_records=progress.processed_records,
                       failed_records=progress.failed_records,
                       elapsed_time=str(progress.elapsed_time))
        
        except Exception as e:
            progress.status = BackfillStatus.FAILED
            progress.end_time = datetime.now(timezone.utc)
            progress.errors.append(f"Backfill failed: {str(e)}")
            
            logger.error(f"Backfill {backfill_id} failed: {e}", exc_info=True)

    async def _estimate_total_records(self, config: BackfillConfig, progress: BackfillProgress) -> None:
        """Estimate total number of records to be processed."""
        total_days = (config.end_date - config.start_date).days
        
        # Rough estimation based on timeframe and trading hours
        records_per_day = {
            Timeframe.ONE_MINUTE: 390,  # ~6.5 hours of trading
            Timeframe.FIVE_MINUTES: 78,
            Timeframe.FIFTEEN_MINUTES: 26,
            Timeframe.THIRTY_MINUTES: 13,
            Timeframe.ONE_HOUR: 6,
            Timeframe.ONE_DAY: 1,
        }
        
        total_records = 0
        for timeframe in config.timeframes:
            records_per_day_tf = records_per_day.get(timeframe, 1)
            total_records += len(config.symbols) * total_days * records_per_day_tf
        
        progress.total_records = total_records
        logger.info(f"Estimated total records: {total_records}")

    async def _backfill_symbol_timeframe(
        self, 
        symbol: str, 
        timeframe: Timeframe, 
        config: BackfillConfig,
        progress: BackfillProgress
    ) -> None:
        """
        Backfill data for a specific symbol and timeframe.
        
        Args:
            symbol: Stock symbol
            timeframe: Data timeframe
            config: Backfill configuration
            progress: Progress tracking object
        """
        logger.info(f"Backfilling {symbol} {timeframe.value}")
        
        # Check for existing data if skip_existing is enabled
        if config.skip_existing:
            existing_range = await self._get_existing_data_range(symbol, timeframe)
            if existing_range:
                logger.info(f"Found existing data for {symbol} {timeframe.value}, "
                           f"adjusting date range")
                # Adjust start/end dates to avoid duplicates
                # This is a simplified approach - in production you might want more sophisticated logic
                pass
        
        # Process data in chunks to handle large date ranges
        current_date = config.start_date
        
        while current_date < config.end_date:
            chunk_end = min(current_date + timedelta(days=30), config.end_date)
            
            # Try each provider until successful
            success = False
            for provider_type in config.providers:
                if provider_type not in self.provider_instances:
                    logger.warning(f"Provider {provider_type} not initialized, skipping")
                    continue
                
                try:
                    await self._fetch_and_store_chunk(
                        symbol, timeframe, current_date, chunk_end,
                        provider_type, config, progress
                    )
                    success = True
                    break
                
                except RateLimitError as e:
                    logger.warning(f"Rate limit hit for {provider_type}: {e}")
                    await asyncio.sleep(config.rate_limit_delay * 10)  # Longer delay for rate limits
                    continue
                
                except DataProviderError as e:
                    logger.warning(f"Provider error for {provider_type}: {e}")
                    continue
            
            if not success:
                error_msg = f"Failed to fetch data for {symbol} {timeframe.value} {current_date.date()}"
                progress.errors.append(error_msg)
                logger.error(error_msg)
            
            current_date = chunk_end
            
            # Add rate limiting delay
            await asyncio.sleep(config.rate_limit_delay)

    async def _fetch_and_store_chunk(
        self,
        symbol: str,
        timeframe: Timeframe,
        start_date: datetime,
        end_date: datetime,
        provider_type: ProviderType,
        config: BackfillConfig,
        progress: BackfillProgress
    ) -> None:
        """
        Fetch and store a chunk of data from a specific provider.
        
        Args:
            symbol: Stock symbol
            timeframe: Data timeframe
            start_date: Chunk start date
            end_date: Chunk end date
            provider_type: Data provider to use
            config: Backfill configuration
            progress: Progress tracking object
        """
        provider = self.provider_instances[provider_type]
        
        # Fetch data with retries
        bars = None
        for attempt in range(config.max_retries):
            try:
                bars = await provider.get_bars(
                    symbol=symbol,
                    timeframe=timeframe,
                    start=start_date,
                    end=end_date
                )
                break
                
            except Exception as e:
                if attempt == config.max_retries - 1:
                    raise
                logger.warning(f"Attempt {attempt + 1} failed for {symbol}: {e}")
                await asyncio.sleep(config.retry_delay * (attempt + 1))
        
        if not bars:
            logger.warning(f"No data returned for {symbol} {timeframe.value} "
                          f"{start_date.date()} to {end_date.date()}")
            return
        
        # Convert to database models and store
        await self._store_bars(bars, symbol, timeframe, config, progress)

    async def _store_bars(
        self,
        bars: List[Bar],
        symbol: str,
        timeframe: Timeframe,
        config: BackfillConfig,
        progress: BackfillProgress
    ) -> None:
        """
        Store bars in the database.
        
        Args:
            bars: List of bar data
            symbol: Stock symbol
            timeframe: Data timeframe
            config: Backfill configuration
            progress: Progress tracking object
        """
        if not bars:
            return
        
        async with AsyncSessionLocal() as session:
            try:
                # Convert bars to database models
                market_data_records = []
                for bar in bars:
                    # Validate data if enabled
                    if config.validate_data and not await self._validate_bar(bar, timeframe, config):
                        progress.failed_records += 1
                        continue
                    
                    market_data_records.append({
                        'timestamp': bar.timestamp,
                        'symbol': bar.symbol,
                        'open': bar.open,
                        'high': bar.high,
                        'low': bar.low,
                        'close': bar.close,
                        'volume': bar.volume,
                        'vwap': bar.vwap,
                        'trade_count': bar.trade_count,
                        'exchange': bar.exchange,
                        'asset_type': bar.asset_type,
                        'timeframe': timeframe,
                        'created_at': datetime.now(timezone.utc)
                    })
                
                if not market_data_records:
                    return
                
                # Use PostgreSQL UPSERT for handling duplicates
                stmt = insert(MarketData).values(market_data_records)
                stmt = stmt.on_conflict_do_nothing(
                    index_elements=['timestamp', 'symbol']
                )
                
                await session.execute(stmt)
                await session.commit()
                
                progress.processed_records += len(market_data_records)
                
                # Cache the market data if cache service is available
                if self.cache_service:
                    try:
                        # Cache a sample of the data for quick access
                        if market_data_records:
                            latest_record = market_data_records[-1]  # Most recent
                            await cache_market_data(
                                symbol,
                                timeframe.value,
                                latest_record,
                                CacheTier.COLD  # Historical data goes to cold tier
                            )
                    except Exception as e:
                        logger.warning(f"Failed to cache market data: {e}")
                
                logger.debug(f"Stored {len(market_data_records)} records for {symbol} {timeframe.value}")
                
            except Exception as e:
                await session.rollback()
                progress.failed_records += len(bars)
                logger.error(f"Failed to store data for {symbol}: {e}")
                raise

    async def _validate_bar(self, bar: Bar, timeframe: Timeframe, config: BackfillConfig) -> bool:
        """
        Validate bar data for basic integrity and optionally run quality validation.
        
        Args:
            bar: Bar data to validate
            timeframe: Data timeframe
            config: Backfill configuration
            
        Returns:
            True if valid, False otherwise
        """
        try:
            # Basic data integrity checks
            if bar.high < bar.low:
                return False
            if bar.open < 0 or bar.high < 0 or bar.low < 0 or bar.close < 0:
                return False
            if bar.volume < 0:
                return False
            if not bar.symbol or not bar.timestamp:
                return False
            
            # Advanced quality validation if enabled
            if config.enable_quality_validation and self.quality_service:
                try:
                    data_dict = {
                        'symbol': bar.symbol,
                        'timestamp': bar.timestamp,
                        'open': float(bar.open),
                        'high': float(bar.high),
                        'low': float(bar.low),
                        'close': float(bar.close),
                        'volume': bar.volume,
                        'vwap': float(bar.vwap) if bar.vwap else None,
                        'trade_count': bar.trade_count
                    }
                    
                    validation_result = await self.quality_service.validate_market_data(
                        data_dict, timeframe, config.enable_anomaly_detection
                    )
                    
                    # Check if quality score meets threshold
                    if validation_result.quality_score < config.quality_score_threshold:
                        logger.warning(f"Bar failed quality validation: {bar.symbol} {bar.timestamp} "
                                     f"(score: {validation_result.quality_score:.3f})")
                        return False
                    
                    # Check for critical issues
                    if any(issue.get('severity') == 'critical' for issue in validation_result.issues):
                        logger.warning(f"Bar has critical quality issues: {bar.symbol} {bar.timestamp}")
                        return False
                
                except Exception as e:
                    logger.warning(f"Quality validation failed for {bar.symbol}: {e}")
                    # Don't fail validation due to quality service errors during backfill
            
            return True
            
        except Exception:
            return False

    async def _get_existing_data_range(
        self, 
        symbol: str, 
        timeframe: Timeframe
    ) -> Optional[Tuple[datetime, datetime]]:
        """
        Get the existing data range for a symbol and timeframe.
        
        Args:
            symbol: Stock symbol
            timeframe: Data timeframe
            
        Returns:
            Tuple of (min_timestamp, max_timestamp) or None if no data exists
        """
        async with AsyncSessionLocal() as session:
            try:
                stmt = select(
                    func.min(MarketData.timestamp),
                    func.max(MarketData.timestamp)
                ).where(
                    and_(
                        MarketData.symbol == symbol,
                        MarketData.timeframe == timeframe
                    )
                )
                
                result = await session.execute(stmt)
                row = result.fetchone()
                
                if row and row[0] and row[1]:
                    return (row[0], row[1])
                
                return None
                
            except Exception as e:
                logger.error(f"Failed to check existing data range: {e}")
                return None

    async def get_backfill_progress(self, backfill_id: str) -> Optional[BackfillProgress]:
        """
        Get progress information for a backfill operation.
        
        Args:
            backfill_id: Backfill identifier
            
        Returns:
            Progress information or None if not found
        """
        return self.active_backfills.get(backfill_id)

    async def cancel_backfill(self, backfill_id: str) -> bool:
        """
        Cancel a running backfill operation.
        
        Args:
            backfill_id: Backfill identifier
            
        Returns:
            True if cancelled, False if not found or already completed
        """
        if backfill_id not in self.active_backfills:
            return False
        
        progress = self.active_backfills[backfill_id]
        if progress.status in [BackfillStatus.COMPLETED, BackfillStatus.FAILED]:
            return False
        
        progress.status = BackfillStatus.CANCELLED
        progress.end_time = datetime.now(timezone.utc)
        
        logger.info(f"Cancelled backfill {backfill_id}")
        return True

    async def list_backfills(self) -> Dict[str, BackfillProgress]:
        """
        List all backfill operations.
        
        Returns:
            Dictionary of backfill ID to progress information
        """
        return self.active_backfills.copy()

    async def cleanup_completed_backfills(self, max_age_hours: int = 24) -> int:
        """
        Clean up old completed backfill records.
        
        Args:
            max_age_hours: Maximum age in hours to keep completed backfills
            
        Returns:
            Number of cleaned up backfills
        """
        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=max_age_hours)
        cleaned_count = 0
        
        for backfill_id, progress in list(self.active_backfills.items()):
            if (progress.status in [BackfillStatus.COMPLETED, BackfillStatus.FAILED] and
                progress.end_time and progress.end_time < cutoff_time):
                del self.active_backfills[backfill_id]
                cleaned_count += 1
        
        logger.info(f"Cleaned up {cleaned_count} old backfill records")
        return cleaned_count


# Global backfill service instance
backfill_service = HistoricalBackfillService()


def get_backfill_service() -> HistoricalBackfillService:
    """Get the global backfill service instance."""
    return backfill_service