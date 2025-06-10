"""
Polygon API integration for enhanced market data operations.

This module implements the market data provider interface for Polygon,
providing comprehensive market data capabilities with high-quality data feeds.
"""

import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any, Union
from decimal import Decimal
import structlog

from polygon import RESTClient
from polygon.rest.models import Agg, Quote as PolygonQuote, Trade as PolygonTrade

from ..models.enums import AssetType, Timeframe
from .data_provider_base import (
    MarketDataProviderBase, Quote, Bar, Trade,
    DataProviderError, AuthenticationError, RateLimitError
)
from .data_normalization import PolygonDataNormalizer

logger = structlog.get_logger()


class PolygonProvider(MarketDataProviderBase):
    """
    Polygon API provider for market data operations.
    
    Implements MarketDataProviderBase interface to provide comprehensive
    market data capabilities through Polygon's high-quality data feeds.
    
    Note: Polygon primarily focuses on market data, not trading operations.
    """
    
    def __init__(self, api_key: str, secret_key: Optional[str] = None,
                 base_url: Optional[str] = None, **kwargs):
        """
        Initialize Polygon provider.
        
        Args:
            api_key: Polygon API key
            secret_key: Not used by Polygon (API key only)
            base_url: Custom base URL (optional)
            **kwargs: Additional configuration
        """
        super().__init__(api_key, secret_key, base_url, **kwargs)
        
        # Set up Polygon REST client
        self.client = RESTClient(
            api_key=api_key,
            base_url=base_url or "https://api.polygon.io"
        )
        
        # Test connection
        try:
            # Simple test call to verify API key
            list(self.client.get_ticker_details("AAPL"))
            logger.info("Polygon provider initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize Polygon provider: {e}")
            raise AuthenticationError(f"Polygon authentication failed: {e}")
    
    def _convert_timespan(self, timeframe: Timeframe) -> tuple[str, int]:
        """Convert internal timeframe to Polygon timespan and multiplier."""
        timeframe_mapping = {
            Timeframe.ONE_MINUTE: ("minute", 1),
            Timeframe.FIVE_MINUTES: ("minute", 5),
            Timeframe.FIFTEEN_MINUTES: ("minute", 15),
            Timeframe.THIRTY_MINUTES: ("minute", 30),
            Timeframe.ONE_HOUR: ("hour", 1),
            Timeframe.FOUR_HOURS: ("hour", 4),
            Timeframe.ONE_DAY: ("day", 1),
            Timeframe.ONE_WEEK: ("week", 1),
            Timeframe.ONE_MONTH: ("month", 1),
        }
        timespan, multiplier = timeframe_mapping.get(timeframe, ("minute", 1))
        return timespan, multiplier
    
    def _format_date(self, dt: datetime) -> str:
        """Format datetime for Polygon API."""
        return dt.strftime('%Y-%m-%d')
    
    async def get_quote(self, symbol: str, asof: Optional[datetime] = None) -> Quote:
        """Get the latest quote for a symbol."""
        try:
            loop = asyncio.get_event_loop()
            
            if asof:
                # Get historical quote - Polygon supports this
                quote_data = await loop.run_in_executor(
                    None,
                    lambda: self.client.get_last_quote(
                        ticker=symbol,
                        timestamp=asof
                    )
                )
            else:
                # Get latest quote
                quote_data = await loop.run_in_executor(
                    None,
                    lambda: self.client.get_last_quote(ticker=symbol)
                )
            
            if not quote_data:
                raise DataProviderError(f"No quote data available for {symbol}")
            
            # Convert Polygon quote to our format
            quote_dict = {
                'timestamp': quote_data.timestamp if hasattr(quote_data, 'timestamp') else datetime.now(timezone.utc),
                'bid': quote_data.bid if hasattr(quote_data, 'bid') else 0,
                'ask': quote_data.ask if hasattr(quote_data, 'ask') else 0,
                'bid_size': quote_data.bid_size if hasattr(quote_data, 'bid_size') else None,
                'ask_size': quote_data.ask_size if hasattr(quote_data, 'ask_size') else None,
                'exchange': quote_data.exchange if hasattr(quote_data, 'exchange') else None,
            }
            
            return PolygonDataNormalizer.normalize_quote(quote_dict, symbol)
            
        except Exception as e:
            logger.error(f"Error getting quote for {symbol}: {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError(f"Rate limit exceeded for {symbol}")
            raise DataProviderError(f"Failed to get quote for {symbol}: {e}")
    
    async def get_quotes(self, symbols: List[str], asof: Optional[datetime] = None) -> List[Quote]:
        """Get the latest quotes for multiple symbols."""
        try:
            # Polygon doesn't have batch quotes, so we'll make individual requests
            # with rate limiting consideration
            quotes = []
            
            for symbol in symbols:
                try:
                    quote = await self.get_quote(symbol, asof)
                    quotes.append(quote)
                    
                    # Add small delay to avoid rate limits
                    await asyncio.sleep(0.1)
                    
                except Exception as e:
                    logger.warning(f"Failed to get quote for {symbol}: {e}")
                    continue
            
            return quotes
            
        except Exception as e:
            logger.error(f"Error getting quotes for {symbols}: {e}")
            raise DataProviderError(f"Failed to get quotes: {e}")
    
    async def get_bars(self, symbol: str, timeframe: Timeframe,
                      start: datetime, end: Optional[datetime] = None,
                      limit: Optional[int] = None) -> List[Bar]:
        """Get historical bars for a symbol."""
        try:
            loop = asyncio.get_event_loop()
            timespan, multiplier = self._convert_timespan(timeframe)
            
            # Default end to now if not provided
            if not end:
                end = datetime.now(timezone.utc)
            
            # Get aggregates (bars) from Polygon
            aggs = await loop.run_in_executor(
                None,
                lambda: list(self.client.get_aggs(
                    ticker=symbol,
                    multiplier=multiplier,
                    timespan=timespan,
                    from_=self._format_date(start),
                    to=self._format_date(end),
                    limit=limit
                ))
            )
            
            bars = []
            for agg in aggs:
                try:
                    # Convert Polygon aggregate to our format
                    bar_dict = {
                        't': agg.timestamp,
                        'o': agg.open,
                        'h': agg.high,
                        'l': agg.low,
                        'c': agg.close,
                        'v': agg.volume,
                        'vw': agg.vwap if hasattr(agg, 'vwap') else None,
                        'n': agg.transactions if hasattr(agg, 'transactions') else None,
                    }
                    
                    bar = PolygonDataNormalizer.normalize_bar(bar_dict, symbol, timeframe)
                    bars.append(bar)
                    
                except Exception as e:
                    logger.warning(f"Failed to normalize bar for {symbol}: {e}")
                    continue
            
            return bars
            
        except Exception as e:
            logger.error(f"Error getting bars for {symbol}: {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError(f"Rate limit exceeded for {symbol}")
            raise DataProviderError(f"Failed to get bars for {symbol}: {e}")
    
    async def get_trades(self, symbol: str, start: datetime,
                        end: Optional[datetime] = None,
                        limit: Optional[int] = None) -> List[Trade]:
        """Get trade data for a symbol."""
        try:
            loop = asyncio.get_event_loop()
            
            # Default end to now if not provided
            if not end:
                end = datetime.now(timezone.utc)
            
            # Get trades from Polygon
            trades_data = await loop.run_in_executor(
                None,
                lambda: list(self.client.get_trades(
                    ticker=symbol,
                    timestamp_gte=start,
                    timestamp_lte=end,
                    limit=limit
                ))
            )
            
            trades = []
            for trade_data in trades_data:
                try:
                    # Convert Polygon trade to our format
                    trade_dict = {
                        't': trade_data.timestamp,
                        'p': trade_data.price,
                        's': trade_data.size,
                        'x': trade_data.exchange if hasattr(trade_data, 'exchange') else None,
                        'c': trade_data.conditions if hasattr(trade_data, 'conditions') else None,
                    }
                    
                    trade = PolygonDataNormalizer.normalize_trade(trade_dict, symbol)
                    trades.append(trade)
                    
                except Exception as e:
                    logger.warning(f"Failed to normalize trade for {symbol}: {e}")
                    continue
            
            return trades
            
        except Exception as e:
            logger.error(f"Error getting trades for {symbol}: {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError(f"Rate limit exceeded for {symbol}")
            raise DataProviderError(f"Failed to get trades for {symbol}: {e}")
    
    async def get_market_status(self) -> Dict[str, Any]:
        """Get current market status."""
        try:
            loop = asyncio.get_event_loop()
            
            # Get market status from Polygon
            status_data = await loop.run_in_executor(
                None,
                lambda: self.client.get_market_status()
            )
            
            return {
                'market': status_data.market if hasattr(status_data, 'market') else 'unknown',
                'serverTime': status_data.serverTime if hasattr(status_data, 'serverTime') else None,
                'exchanges': {
                    exchange.name: {
                        'market': exchange.market if hasattr(exchange, 'market') else 'unknown',
                        'status': exchange.status if hasattr(exchange, 'status') else 'unknown'
                    }
                    for exchange in (status_data.exchanges if hasattr(status_data, 'exchanges') else [])
                },
                'currencies': {
                    currency.currency: {
                        'market': currency.market if hasattr(currency, 'market') else 'unknown', 
                        'status': currency.status if hasattr(currency, 'status') else 'unknown'
                    }
                    for currency in (status_data.currencies if hasattr(status_data, 'currencies') else [])
                }
            }
            
        except Exception as e:
            logger.error(f"Error getting market status: {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError("Rate limit exceeded")
            raise DataProviderError(f"Failed to get market status: {e}")
    
    async def search_symbols(self, query: str, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        """Search for symbols matching a query."""
        try:
            loop = asyncio.get_event_loop()
            
            # Search tickers using Polygon
            tickers = await loop.run_in_executor(
                None,
                lambda: list(self.client.list_tickers(
                    search=query,
                    limit=limit or 100
                ))
            )
            
            results = []
            for ticker in tickers:
                result = {
                    'symbol': ticker.ticker if hasattr(ticker, 'ticker') else '',
                    'name': ticker.name if hasattr(ticker, 'name') else '',
                    'market': ticker.market if hasattr(ticker, 'market') else '',
                    'locale': ticker.locale if hasattr(ticker, 'locale') else '',
                    'primary_exchange': ticker.primary_exchange if hasattr(ticker, 'primary_exchange') else '',
                    'type': ticker.type if hasattr(ticker, 'type') else '',
                    'active': ticker.active if hasattr(ticker, 'active') else True,
                    'currency_symbol': ticker.currency_symbol if hasattr(ticker, 'currency_symbol') else '',
                    'cik': ticker.cik if hasattr(ticker, 'cik') else '',
                    'composite_figi': ticker.composite_figi if hasattr(ticker, 'composite_figi') else '',
                    'share_class_figi': ticker.share_class_figi if hasattr(ticker, 'share_class_figi') else '',
                    'last_updated_utc': ticker.last_updated_utc if hasattr(ticker, 'last_updated_utc') else ''
                }
                results.append(result)
            
            return results
            
        except Exception as e:
            logger.error(f"Error searching symbols with query '{query}': {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError("Rate limit exceeded")
            raise DataProviderError(f"Failed to search symbols: {e}")
    
    # Additional Polygon-specific methods
    
    async def get_ticker_details(self, symbol: str) -> Dict[str, Any]:
        """Get detailed information about a ticker."""
        try:
            loop = asyncio.get_event_loop()
            
            details = await loop.run_in_executor(
                None,
                lambda: self.client.get_ticker_details(symbol)
            )
            
            return {
                'ticker': details.ticker if hasattr(details, 'ticker') else symbol,
                'name': details.name if hasattr(details, 'name') else '',
                'market': details.market if hasattr(details, 'market') else '',
                'locale': details.locale if hasattr(details, 'locale') else '',
                'primary_exchange': details.primary_exchange if hasattr(details, 'primary_exchange') else '',
                'type': details.type if hasattr(details, 'type') else '',
                'active': details.active if hasattr(details, 'active') else True,
                'currency_name': details.currency_name if hasattr(details, 'currency_name') else '',
                'description': details.description if hasattr(details, 'description') else '',
                'homepage_url': details.homepage_url if hasattr(details, 'homepage_url') else '',
                'total_employees': details.total_employees if hasattr(details, 'total_employees') else None,
                'list_date': details.list_date if hasattr(details, 'list_date') else '',
                'branding': {
                    'logo_url': details.branding.logo_url if hasattr(details, 'branding') and hasattr(details.branding, 'logo_url') else '',
                    'icon_url': details.branding.icon_url if hasattr(details, 'branding') and hasattr(details.branding, 'icon_url') else ''
                } if hasattr(details, 'branding') else {},
                'share_class_shares_outstanding': details.share_class_shares_outstanding if hasattr(details, 'share_class_shares_outstanding') else None,
                'weighted_shares_outstanding': details.weighted_shares_outstanding if hasattr(details, 'weighted_shares_outstanding') else None,
                'market_cap': details.market_cap if hasattr(details, 'market_cap') else None
            }
            
        except Exception as e:
            logger.error(f"Error getting ticker details for {symbol}: {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError(f"Rate limit exceeded for {symbol}")
            raise DataProviderError(f"Failed to get ticker details for {symbol}: {e}")
    
    async def get_news(self, symbol: Optional[str] = None, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        """Get news articles for a ticker or general market news."""
        try:
            loop = asyncio.get_event_loop()
            
            if symbol:
                news = await loop.run_in_executor(
                    None,
                    lambda: list(self.client.get_ticker_news(
                        ticker=symbol,
                        limit=limit or 10
                    ))
                )
            else:
                news = await loop.run_in_executor(
                    None,
                    lambda: list(self.client.get_ticker_news(limit=limit or 10))
                )
            
            articles = []
            for article in news:
                article_data = {
                    'id': article.id if hasattr(article, 'id') else '',
                    'publisher': {
                        'name': article.publisher.name if hasattr(article, 'publisher') and hasattr(article.publisher, 'name') else '',
                        'homepage_url': article.publisher.homepage_url if hasattr(article, 'publisher') and hasattr(article.publisher, 'homepage_url') else '',
                        'logo_url': article.publisher.logo_url if hasattr(article, 'publisher') and hasattr(article.publisher, 'logo_url') else '',
                        'favicon_url': article.publisher.favicon_url if hasattr(article, 'publisher') and hasattr(article.publisher, 'favicon_url') else ''
                    } if hasattr(article, 'publisher') else {},
                    'title': article.title if hasattr(article, 'title') else '',
                    'author': article.author if hasattr(article, 'author') else '',
                    'published_utc': article.published_utc if hasattr(article, 'published_utc') else '',
                    'article_url': article.article_url if hasattr(article, 'article_url') else '',
                    'tickers': article.tickers if hasattr(article, 'tickers') else [],
                    'image_url': article.image_url if hasattr(article, 'image_url') else '',
                    'description': article.description if hasattr(article, 'description') else '',
                    'keywords': article.keywords if hasattr(article, 'keywords') else []
                }
                articles.append(article_data)
            
            return articles
            
        except Exception as e:
            logger.error(f"Error getting news for {symbol}: {e}")
            if "rate limit" in str(e).lower():
                raise RateLimitError("Rate limit exceeded")
            raise DataProviderError(f"Failed to get news: {e}")