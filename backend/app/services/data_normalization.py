"""
Data normalization utilities for converting provider-specific responses 
to standardized models.

This module handles data transformation, timezone conversions, and field mapping
to ensure consistent data structures across all providers.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Union
from decimal import Decimal
import pytz
import structlog

from ..models.enums import AssetType, OrderSide, OrderType, OrderStatus, Timeframe
from .data_provider_base import Quote, Bar, Trade, Position, Order, Account

logger = structlog.get_logger()


class DataNormalizer:
    """Utility class for normalizing data from different providers."""
    
    @staticmethod
    def normalize_timestamp(timestamp: Union[str, int, datetime], 
                          source_tz: Optional[str] = None) -> datetime:
        """
        Normalize timestamp to UTC datetime.
        
        Args:
            timestamp: Timestamp in various formats
            source_tz: Source timezone (if known)
            
        Returns:
            UTC datetime object
        """
        try:
            if isinstance(timestamp, str):
                # Try parsing ISO format first
                try:
                    dt = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
                except ValueError:
                    # Fall back to pandas timestamp parsing
                    import pandas as pd
                    dt = pd.to_datetime(timestamp).to_pydatetime()
            elif isinstance(timestamp, int):
                # Assume Unix timestamp
                if timestamp > 1e10:  # Milliseconds
                    dt = datetime.fromtimestamp(timestamp / 1000, tz=timezone.utc)
                else:  # Seconds
                    dt = datetime.fromtimestamp(timestamp, tz=timezone.utc)
            elif isinstance(timestamp, datetime):
                dt = timestamp
            else:
                raise ValueError(f"Unsupported timestamp type: {type(timestamp)}")
            
            # Convert to UTC if not already
            if dt.tzinfo is None:
                if source_tz:
                    source_timezone = pytz.timezone(source_tz)
                    dt = source_timezone.localize(dt)
                else:
                    # Assume US Eastern time for stock market data
                    eastern = pytz.timezone('US/Eastern')
                    dt = eastern.localize(dt)
            
            return dt.astimezone(timezone.utc)
            
        except Exception as e:
            logger.error(f"Error normalizing timestamp {timestamp}: {e}")
            raise ValueError(f"Cannot normalize timestamp: {timestamp}")
    
    @staticmethod
    def normalize_decimal(value: Union[str, int, float, Decimal], 
                         precision: int = 4) -> Decimal:
        """
        Normalize numeric value to Decimal with specified precision.
        
        Args:
            value: Numeric value in various formats
            precision: Number of decimal places
            
        Returns:
            Decimal object
        """
        try:
            if value is None:
                return Decimal('0')
            
            if isinstance(value, Decimal):
                return value.quantize(Decimal(f"0.{'0' * precision}"))
            
            decimal_value = Decimal(str(value))
            return decimal_value.quantize(Decimal(f"0.{'0' * precision}"))
            
        except Exception as e:
            logger.error(f"Error normalizing decimal {value}: {e}")
            return Decimal('0')
    
    @staticmethod
    def normalize_symbol(symbol: str) -> str:
        """
        Normalize symbol format.
        
        Args:
            symbol: Symbol in provider-specific format
            
        Returns:
            Standardized symbol format
        """
        if not symbol:
            return ""
        
        # Remove common prefixes/suffixes and standardize
        normalized = symbol.upper().strip()
        
        # Handle crypto pairs (e.g., BTC/USD -> BTCUSD)
        if '/' in normalized:
            normalized = normalized.replace('/', '')
        
        # Handle other separators
        normalized = normalized.replace('-', '').replace('_', '')
        
        return normalized
    
    @staticmethod
    def normalize_asset_type(asset_type: Union[str, AssetType]) -> AssetType:
        """
        Normalize asset type to standard enum.
        
        Args:
            asset_type: Asset type in various formats
            
        Returns:
            AssetType enum value
        """
        if isinstance(asset_type, AssetType):
            return asset_type
        
        if not asset_type:
            return AssetType.STOCK
        
        asset_str = str(asset_type).lower()
        
        # Map common variations
        asset_mapping = {
            'stock': AssetType.STOCK,
            'equity': AssetType.STOCK,
            'option': AssetType.OPTION,
            'crypto': AssetType.CRYPTO,
            'cryptocurrency': AssetType.CRYPTO,
            'forex': AssetType.FOREX,
            'fx': AssetType.FOREX,
            'currency': AssetType.FOREX,
        }
        
        return asset_mapping.get(asset_str, AssetType.STOCK)
    
    @staticmethod
    def normalize_timeframe(timeframe: Union[str, Timeframe]) -> Timeframe:
        """
        Normalize timeframe to standard enum.
        
        Args:
            timeframe: Timeframe in various formats
            
        Returns:
            Timeframe enum value
        """
        if isinstance(timeframe, Timeframe):
            return timeframe
        
        if not timeframe:
            return Timeframe.ONE_MINUTE
        
        timeframe_str = str(timeframe).lower()
        
        # Map common variations
        timeframe_mapping = {
            '1min': Timeframe.ONE_MINUTE,
            '1m': Timeframe.ONE_MINUTE,
            'minute': Timeframe.ONE_MINUTE,
            '5min': Timeframe.FIVE_MINUTES,
            '5m': Timeframe.FIVE_MINUTES,
            '15min': Timeframe.FIFTEEN_MINUTES,
            '15m': Timeframe.FIFTEEN_MINUTES,
            '30min': Timeframe.THIRTY_MINUTES,
            '30m': Timeframe.THIRTY_MINUTES,
            '1hour': Timeframe.ONE_HOUR,
            '1h': Timeframe.ONE_HOUR,
            'hour': Timeframe.ONE_HOUR,
            '4hour': Timeframe.FOUR_HOURS,
            '4h': Timeframe.FOUR_HOURS,
            '1day': Timeframe.ONE_DAY,
            '1d': Timeframe.ONE_DAY,
            'day': Timeframe.ONE_DAY,
            'daily': Timeframe.ONE_DAY,
            '1week': Timeframe.ONE_WEEK,
            '1w': Timeframe.ONE_WEEK,
            'week': Timeframe.ONE_WEEK,
            'weekly': Timeframe.ONE_WEEK,
            '1month': Timeframe.ONE_MONTH,
            '1M': Timeframe.ONE_MONTH,
            'month': Timeframe.ONE_MONTH,
            'monthly': Timeframe.ONE_MONTH,
        }
        
        return timeframe_mapping.get(timeframe_str, Timeframe.ONE_MINUTE)


class AlpacaDataNormalizer(DataNormalizer):
    """Alpaca-specific data normalization utilities."""
    
    @classmethod
    def normalize_quote(cls, data: Dict[str, Any], symbol: str) -> Quote:
        """Normalize Alpaca quote data to standard Quote model."""
        try:
            return Quote(
                symbol=cls.normalize_symbol(symbol),
                timestamp=cls.normalize_timestamp(data.get('timestamp', data.get('t'))),
                bid=cls.normalize_decimal(data.get('bid_price', data.get('bp', 0))),
                ask=cls.normalize_decimal(data.get('ask_price', data.get('ap', 0))),
                bid_size=data.get('bid_size', data.get('bs')),
                ask_size=data.get('ask_size', data.get('as')),
                exchange=data.get('exchange'),
                asset_type=cls.normalize_asset_type(data.get('asset_class', 'stock'))
            )
        except Exception as e:
            logger.error(f"Error normalizing Alpaca quote for {symbol}: {e}")
            raise
    
    @classmethod
    def normalize_bar(cls, data: Dict[str, Any], symbol: str, 
                     timeframe: Timeframe = Timeframe.ONE_MINUTE) -> Bar:
        """Normalize Alpaca bar data to standard Bar model."""
        try:
            return Bar(
                symbol=cls.normalize_symbol(symbol),
                timestamp=cls.normalize_timestamp(data.get('timestamp', data.get('t'))),
                open=cls.normalize_decimal(data.get('open', data.get('o', 0))),
                high=cls.normalize_decimal(data.get('high', data.get('h', 0))),
                low=cls.normalize_decimal(data.get('low', data.get('l', 0))),
                close=cls.normalize_decimal(data.get('close', data.get('c', 0))),
                volume=int(data.get('volume', data.get('v', 0))),
                vwap=cls.normalize_decimal(data.get('vwap')) if data.get('vwap') else None,
                trade_count=data.get('trade_count', data.get('n')),
                exchange=data.get('exchange'),
                asset_type=cls.normalize_asset_type(data.get('asset_class', 'stock')),
                timeframe=timeframe
            )
        except Exception as e:
            logger.error(f"Error normalizing Alpaca bar for {symbol}: {e}")
            raise
    
    @classmethod
    def normalize_trade(cls, data: Dict[str, Any], symbol: str) -> Trade:
        """Normalize Alpaca trade data to standard Trade model."""
        try:
            return Trade(
                symbol=cls.normalize_symbol(symbol),
                timestamp=cls.normalize_timestamp(data.get('timestamp', data.get('t'))),
                price=cls.normalize_decimal(data.get('price', data.get('p', 0))),
                size=int(data.get('size', data.get('s', 0))),
                exchange=data.get('exchange', data.get('x')),
                conditions=data.get('conditions', data.get('c')),
                asset_type=cls.normalize_asset_type(data.get('asset_class', 'stock'))
            )
        except Exception as e:
            logger.error(f"Error normalizing Alpaca trade for {symbol}: {e}")
            raise


class PolygonDataNormalizer(DataNormalizer):
    """Polygon-specific data normalization utilities."""
    
    @classmethod
    def normalize_quote(cls, data: Dict[str, Any], symbol: str) -> Quote:
        """Normalize Polygon quote data to standard Quote model."""
        try:
            # Polygon uses different field names
            return Quote(
                symbol=cls.normalize_symbol(symbol),
                timestamp=cls.normalize_timestamp(data.get('timestamp', data.get('t'))),
                bid=cls.normalize_decimal(data.get('bid', data.get('p', 0))),
                ask=cls.normalize_decimal(data.get('ask', data.get('P', 0))),
                bid_size=data.get('bid_size', data.get('s')),
                ask_size=data.get('ask_size', data.get('S')),
                exchange=data.get('exchange', data.get('x')),
                asset_type=cls._determine_polygon_asset_type(symbol)
            )
        except Exception as e:
            logger.error(f"Error normalizing Polygon quote for {symbol}: {e}")
            raise
    
    @classmethod
    def normalize_bar(cls, data: Dict[str, Any], symbol: str,
                     timeframe: Timeframe = Timeframe.ONE_MINUTE) -> Bar:
        """Normalize Polygon bar data to standard Bar model."""
        try:
            return Bar(
                symbol=cls.normalize_symbol(symbol),
                timestamp=cls.normalize_timestamp(data.get('t')),
                open=cls.normalize_decimal(data.get('o', 0)),
                high=cls.normalize_decimal(data.get('h', 0)),
                low=cls.normalize_decimal(data.get('l', 0)),
                close=cls.normalize_decimal(data.get('c', 0)),
                volume=int(data.get('v', 0)),
                vwap=cls.normalize_decimal(data.get('vw')) if data.get('vw') else None,
                trade_count=data.get('n'),
                exchange=None,  # Polygon aggregates across exchanges
                asset_type=cls._determine_polygon_asset_type(symbol),
                timeframe=timeframe
            )
        except Exception as e:
            logger.error(f"Error normalizing Polygon bar for {symbol}: {e}")
            raise
    
    @classmethod
    def normalize_trade(cls, data: Dict[str, Any], symbol: str) -> Trade:
        """Normalize Polygon trade data to standard Trade model."""
        try:
            return Trade(
                symbol=cls.normalize_symbol(symbol),
                timestamp=cls.normalize_timestamp(data.get('t')),
                price=cls.normalize_decimal(data.get('p', 0)),
                size=int(data.get('s', 0)),
                exchange=data.get('x'),
                conditions=data.get('c'),
                asset_type=cls._determine_polygon_asset_type(symbol)
            )
        except Exception as e:
            logger.error(f"Error normalizing Polygon trade for {symbol}: {e}")
            raise
    
    @staticmethod
    def _determine_polygon_asset_type(symbol: str) -> AssetType:
        """Determine asset type from Polygon symbol format."""
        if not symbol:
            return AssetType.STOCK
        
        symbol = symbol.upper()
        
        # Crypto symbols often contain USD, USDT, etc.
        if any(crypto_indicator in symbol for crypto_indicator in ['USD', 'BTC', 'ETH']):
            if len(symbol) > 5:  # Likely crypto pair
                return AssetType.CRYPTO
        
        # Forex pairs are typically 6 characters
        if len(symbol) == 6 and symbol.isalpha():
            return AssetType.FOREX
        
        # Options have specific patterns
        if len(symbol) > 6 and any(char.isdigit() for char in symbol):
            return AssetType.OPTION
        
        # Default to stock
        return AssetType.STOCK