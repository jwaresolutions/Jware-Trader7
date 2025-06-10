"""
Alpaca API integration for market data and trading operations.

This module implements the abstract data provider interfaces for Alpaca,
providing both market data and trading capabilities.
"""

import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any, Union
from decimal import Decimal
import structlog

import alpaca_trade_api as tradeapi
from alpaca_trade_api.rest import TimeFrame, TimeFrameUnit

from ..models.enums import AssetType, OrderSide, OrderType, OrderStatus, Timeframe
from .data_provider_base import (
    CombinedProviderBase, Quote, Bar, Trade, Position, Order, Account,
    DataProviderError, AuthenticationError, RateLimitError
)
from .data_normalization import AlpacaDataNormalizer

logger = structlog.get_logger()


class AlpacaProvider(CombinedProviderBase):
    """
    Alpaca API provider for market data and trading operations.
    
    Implements both MarketDataProviderBase and TradingProviderBase interfaces
    to provide comprehensive market data and trading capabilities through Alpaca.
    """
    
    def __init__(self, api_key: str, secret_key: str, 
                 base_url: Optional[str] = None, paper: bool = True, **kwargs):
        """
        Initialize Alpaca provider.
        
        Args:
            api_key: Alpaca API key
            secret_key: Alpaca secret key
            base_url: Custom base URL (optional)
            paper: Whether to use paper trading (default: True)
            **kwargs: Additional configuration
        """
        super().__init__(api_key, secret_key, base_url, paper, **kwargs)
        
        # Set up Alpaca API client
        self.api = tradeapi.REST(
            key_id=api_key,
            secret_key=secret_key,
            base_url=base_url or ('https://paper-api.alpaca.markets' if paper else 'https://api.alpaca.markets'),
            api_version='v2'
        )
        
        # Test connection on initialization
        try:
            self.api.get_account()
            logger.info("Alpaca provider initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize Alpaca provider: {e}")
            raise AuthenticationError(f"Alpaca authentication failed: {e}")
    
    def _convert_timeframe(self, timeframe: Timeframe) -> TimeFrame:
        """Convert internal timeframe to Alpaca TimeFrame."""
        timeframe_mapping = {
            Timeframe.ONE_MINUTE: TimeFrame.Minute,
            Timeframe.FIVE_MINUTES: TimeFrame(5, TimeFrameUnit.Minute),
            Timeframe.FIFTEEN_MINUTES: TimeFrame(15, TimeFrameUnit.Minute),
            Timeframe.THIRTY_MINUTES: TimeFrame(30, TimeFrameUnit.Minute),
            Timeframe.ONE_HOUR: TimeFrame.Hour,
            Timeframe.FOUR_HOURS: TimeFrame(4, TimeFrameUnit.Hour),
            Timeframe.ONE_DAY: TimeFrame.Day,
            Timeframe.ONE_WEEK: TimeFrame.Week,
            Timeframe.ONE_MONTH: TimeFrame.Month,
        }
        return timeframe_mapping.get(timeframe, TimeFrame.Minute)
    
    def _convert_order_side(self, side: OrderSide) -> str:
        """Convert internal order side to Alpaca format."""
        return side.value
    
    def _convert_order_type(self, order_type: OrderType) -> str:
        """Convert internal order type to Alpaca format."""
        type_mapping = {
            OrderType.MARKET: 'market',
            OrderType.LIMIT: 'limit',
            OrderType.STOP: 'stop',
            OrderType.STOP_LIMIT: 'stop_limit',
        }
        return type_mapping.get(order_type, 'market')
    
    def _convert_order_status(self, status: str) -> OrderStatus:
        """Convert Alpaca order status to internal format."""
        status_mapping = {
            'new': OrderStatus.PENDING,
            'partially_filled': OrderStatus.PARTIAL,
            'filled': OrderStatus.FILLED,
            'done_for_day': OrderStatus.CANCELLED,
            'canceled': OrderStatus.CANCELLED,
            'expired': OrderStatus.CANCELLED,
            'replaced': OrderStatus.CANCELLED,
            'pending_cancel': OrderStatus.PENDING,
            'pending_replace': OrderStatus.PENDING,
            'rejected': OrderStatus.REJECTED,
        }
        return status_mapping.get(status.lower(), OrderStatus.PENDING)
    
    # Market Data Methods
    
    async def get_quote(self, symbol: str, asof: Optional[datetime] = None) -> Quote:
        """Get the latest quote for a symbol."""
        try:
            # Run in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            
            if asof:
                # Historical quote - Alpaca doesn't support historical quotes directly
                # Use latest trade data as fallback
                trades = await loop.run_in_executor(
                    None, 
                    lambda: self.api.get_trades(symbol, start=asof, end=asof + timedelta(minutes=1), limit=1)
                )
                if trades:
                    trade = trades[0]
                    # Create synthetic quote from trade data
                    return Quote(
                        symbol=symbol,
                        timestamp=trade.timestamp,
                        bid=Decimal(str(trade.price)) - Decimal('0.01'),
                        ask=Decimal(str(trade.price)) + Decimal('0.01'),
                        bid_size=None,
                        ask_size=None,
                        exchange=trade.exchange,
                        asset_type=AssetType.STOCK
                    )
            
            # Get latest quote
            quote_data = await loop.run_in_executor(None, lambda: self.api.get_latest_quote(symbol))
            
            return AlpacaDataNormalizer.normalize_quote(quote_data._raw, symbol)
            
        except Exception as e:
            logger.error(f"Error getting quote for {symbol}: {e}")
            raise DataProviderError(f"Failed to get quote for {symbol}: {e}")
    
    async def get_quotes(self, symbols: List[str], asof: Optional[datetime] = None) -> List[Quote]:
        """Get the latest quotes for multiple symbols."""
        try:
            loop = asyncio.get_event_loop()
            
            # Alpaca supports batch quotes
            quotes_data = await loop.run_in_executor(
                None, 
                lambda: self.api.get_latest_quotes(symbols)
            )
            
            quotes = []
            for symbol, quote_data in quotes_data.items():
                try:
                    quote = AlpacaDataNormalizer.normalize_quote(quote_data._raw, symbol)
                    quotes.append(quote)
                except Exception as e:
                    logger.warning(f"Failed to normalize quote for {symbol}: {e}")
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
            alpaca_timeframe = self._convert_timeframe(timeframe)
            
            bars_data = await loop.run_in_executor(
                None,
                lambda: self.api.get_bars(
                    symbol,
                    alpaca_timeframe,
                    start=start.strftime('%Y-%m-%d'),
                    end=end.strftime('%Y-%m-%d') if end else None,
                    limit=limit
                )
            )
            
            bars = []
            for bar_data in bars_data:
                try:
                    bar = AlpacaDataNormalizer.normalize_bar(bar_data._raw, symbol, timeframe)
                    bars.append(bar)
                except Exception as e:
                    logger.warning(f"Failed to normalize bar for {symbol}: {e}")
                    continue
            
            return bars
            
        except Exception as e:
            logger.error(f"Error getting bars for {symbol}: {e}")
            raise DataProviderError(f"Failed to get bars for {symbol}: {e}")
    
    async def get_trades(self, symbol: str, start: datetime,
                        end: Optional[datetime] = None,
                        limit: Optional[int] = None) -> List[Trade]:
        """Get trade data for a symbol."""
        try:
            loop = asyncio.get_event_loop()
            
            trades_data = await loop.run_in_executor(
                None,
                lambda: self.api.get_trades(
                    symbol,
                    start=start,
                    end=end,
                    limit=limit
                )
            )
            
            trades = []
            for trade_data in trades_data:
                try:
                    trade = AlpacaDataNormalizer.normalize_trade(trade_data._raw, symbol)
                    trades.append(trade)
                except Exception as e:
                    logger.warning(f"Failed to normalize trade for {symbol}: {e}")
                    continue
            
            return trades
            
        except Exception as e:
            logger.error(f"Error getting trades for {symbol}: {e}")
            raise DataProviderError(f"Failed to get trades for {symbol}: {e}")
    
    async def get_market_status(self) -> Dict[str, Any]:
        """Get current market status."""
        try:
            loop = asyncio.get_event_loop()
            clock = await loop.run_in_executor(None, self.api.get_clock)
            
            return {
                'is_open': clock.is_open,
                'next_open': clock.next_open.isoformat() if clock.next_open else None,
                'next_close': clock.next_close.isoformat() if clock.next_close else None,
                'timestamp': clock.timestamp.isoformat() if clock.timestamp else None
            }
            
        except Exception as e:
            logger.error(f"Error getting market status: {e}")
            raise DataProviderError(f"Failed to get market status: {e}")
    
    async def search_symbols(self, query: str, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        """Search for symbols matching a query."""
        try:
            loop = asyncio.get_event_loop()
            
            # Alpaca doesn't have a direct symbol search, so we'll use assets endpoint
            assets = await loop.run_in_executor(None, self.api.list_assets)
            
            # Filter assets by query
            matching_assets = []
            query_upper = query.upper()
            
            for asset in assets:
                if (query_upper in asset.symbol.upper() or 
                    query_upper in asset.name.upper()):
                    matching_assets.append({
                        'symbol': asset.symbol,
                        'name': asset.name,
                        'exchange': asset.exchange,
                        'asset_class': asset.asset_class,
                        'status': asset.status,
                        'tradable': asset.tradable
                    })
                
                if limit and len(matching_assets) >= limit:
                    break
            
            return matching_assets
            
        except Exception as e:
            logger.error(f"Error searching symbols with query '{query}': {e}")
            raise DataProviderError(f"Failed to search symbols: {e}")
    
    # Trading Methods
    
    async def get_account(self) -> Account:
        """Get account information."""
        try:
            loop = asyncio.get_event_loop()
            account_data = await loop.run_in_executor(None, self.api.get_account)
            
            return Account(
                id=account_data.id,
                equity=Decimal(str(account_data.equity)),
                cash=Decimal(str(account_data.cash)),
                buying_power=Decimal(str(account_data.buying_power)),
                day_trade_buying_power=Decimal(str(account_data.daytrading_buying_power or 0)),
                portfolio_value=Decimal(str(account_data.portfolio_value)),
                last_equity=Decimal(str(account_data.last_equity)),
                currency=account_data.currency or 'USD'
            )
            
        except Exception as e:
            logger.error(f"Error getting account: {e}")
            raise DataProviderError(f"Failed to get account: {e}")
    
    async def get_positions(self) -> List[Position]:
        """Get all current positions."""
        try:
            loop = asyncio.get_event_loop()
            positions_data = await loop.run_in_executor(None, self.api.list_positions)
            
            positions = []
            for pos_data in positions_data:
                position = Position(
                    symbol=pos_data.symbol,
                    qty=Decimal(str(pos_data.qty)),
                    market_value=Decimal(str(pos_data.market_value)),
                    cost_basis=Decimal(str(pos_data.cost_basis)),
                    unrealized_pl=Decimal(str(pos_data.unrealized_pl)),
                    unrealized_plpc=Decimal(str(pos_data.unrealized_plpc)),
                    current_price=Decimal(str(pos_data.current_price)),
                    lastday_price=Decimal(str(pos_data.lastday_price)),
                    change_today=Decimal(str(pos_data.change_today)),
                    asset_type=AssetType.STOCK,
                    side=OrderSide.BUY if Decimal(str(pos_data.qty)) > 0 else OrderSide.SELL
                )
                positions.append(position)
            
            return positions
            
        except Exception as e:
            logger.error(f"Error getting positions: {e}")
            raise DataProviderError(f"Failed to get positions: {e}")
    
    async def get_position(self, symbol: str) -> Optional[Position]:
        """Get position for a specific symbol."""
        try:
            loop = asyncio.get_event_loop()
            
            try:
                pos_data = await loop.run_in_executor(None, lambda: self.api.get_position(symbol))
                
                return Position(
                    symbol=pos_data.symbol,
                    qty=Decimal(str(pos_data.qty)),
                    market_value=Decimal(str(pos_data.market_value)),
                    cost_basis=Decimal(str(pos_data.cost_basis)),
                    unrealized_pl=Decimal(str(pos_data.unrealized_pl)),
                    unrealized_plpc=Decimal(str(pos_data.unrealized_plpc)),
                    current_price=Decimal(str(pos_data.current_price)),
                    lastday_price=Decimal(str(pos_data.lastday_price)),
                    change_today=Decimal(str(pos_data.change_today)),
                    asset_type=AssetType.STOCK,
                    side=OrderSide.BUY if Decimal(str(pos_data.qty)) > 0 else OrderSide.SELL
                )
                
            except Exception:
                # Position doesn't exist
                return None
                
        except Exception as e:
            logger.error(f"Error getting position for {symbol}: {e}")
            raise DataProviderError(f"Failed to get position for {symbol}: {e}")
    
    async def place_order(self, symbol: str, qty: Union[int, Decimal],
                         side: OrderSide, order_type: OrderType,
                         limit_price: Optional[Decimal] = None,
                         stop_price: Optional[Decimal] = None,
                         time_in_force: str = "day") -> Order:
        """Place a new order."""
        try:
            loop = asyncio.get_event_loop()
            
            order_params = {
                'symbol': symbol,
                'qty': str(qty),
                'side': self._convert_order_side(side),
                'type': self._convert_order_type(order_type),
                'time_in_force': time_in_force
            }
            
            if limit_price:
                order_params['limit_price'] = str(limit_price)
            if stop_price:
                order_params['stop_price'] = str(stop_price)
            
            order_data = await loop.run_in_executor(
                None, 
                lambda: self.api.submit_order(**order_params)
            )
            
            return Order(
                id=order_data.id,
                symbol=order_data.symbol,
                qty=Decimal(str(order_data.qty)),
                filled_qty=Decimal(str(order_data.filled_qty or 0)),
                order_type=order_type,
                side=side,
                status=self._convert_order_status(order_data.status),
                submitted_at=order_data.submitted_at,
                filled_at=order_data.filled_at,
                limit_price=Decimal(str(order_data.limit_price)) if order_data.limit_price else None,
                stop_price=Decimal(str(order_data.stop_price)) if order_data.stop_price else None,
                avg_fill_price=Decimal(str(order_data.filled_avg_price)) if order_data.filled_avg_price else None,
                asset_type=AssetType.STOCK
            )
            
        except Exception as e:
            logger.error(f"Error placing order for {symbol}: {e}")
            raise DataProviderError(f"Failed to place order: {e}")
    
    async def get_orders(self, status: Optional[OrderStatus] = None,
                        limit: Optional[int] = None) -> List[Order]:
        """Get orders."""
        try:
            loop = asyncio.get_event_loop()
            
            orders_data = await loop.run_in_executor(
                None,
                lambda: self.api.list_orders(
                    status='all' if not status else status.value,
                    limit=limit
                )
            )
            
            orders = []
            for order_data in orders_data:
                order = Order(
                    id=order_data.id,
                    symbol=order_data.symbol,
                    qty=Decimal(str(order_data.qty)),
                    filled_qty=Decimal(str(order_data.filled_qty or 0)),
                    order_type=OrderType(order_data.order_type),
                    side=OrderSide(order_data.side),
                    status=self._convert_order_status(order_data.status),
                    submitted_at=order_data.submitted_at,
                    filled_at=order_data.filled_at,
                    limit_price=Decimal(str(order_data.limit_price)) if order_data.limit_price else None,
                    stop_price=Decimal(str(order_data.stop_price)) if order_data.stop_price else None,
                    avg_fill_price=Decimal(str(order_data.filled_avg_price)) if order_data.filled_avg_price else None,
                    asset_type=AssetType.STOCK
                )
                orders.append(order)
            
            return orders
            
        except Exception as e:
            logger.error(f"Error getting orders: {e}")
            raise DataProviderError(f"Failed to get orders: {e}")
    
    async def get_order(self, order_id: str) -> Order:
        """Get a specific order by ID."""
        try:
            loop = asyncio.get_event_loop()
            order_data = await loop.run_in_executor(None, lambda: self.api.get_order(order_id))
            
            return Order(
                id=order_data.id,
                symbol=order_data.symbol,
                qty=Decimal(str(order_data.qty)),
                filled_qty=Decimal(str(order_data.filled_qty or 0)),
                order_type=OrderType(order_data.order_type),
                side=OrderSide(order_data.side),
                status=self._convert_order_status(order_data.status),
                submitted_at=order_data.submitted_at,
                filled_at=order_data.filled_at,
                limit_price=Decimal(str(order_data.limit_price)) if order_data.limit_price else None,
                stop_price=Decimal(str(order_data.stop_price)) if order_data.stop_price else None,
                avg_fill_price=Decimal(str(order_data.filled_avg_price)) if order_data.filled_avg_price else None,
                asset_type=AssetType.STOCK
            )
            
        except Exception as e:
            logger.error(f"Error getting order {order_id}: {e}")
            raise DataProviderError(f"Failed to get order: {e}")
    
    async def cancel_order(self, order_id: str) -> bool:
        """Cancel an order."""
        try:
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(None, lambda: self.api.cancel_order(order_id))
            return True
            
        except Exception as e:
            logger.error(f"Error cancelling order {order_id}: {e}")
            raise DataProviderError(f"Failed to cancel order: {e}")
    
    async def cancel_all_orders(self) -> bool:
        """Cancel all open orders."""
        try:
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(None, self.api.cancel_all_orders)
            return True
            
        except Exception as e:
            logger.error(f"Error cancelling all orders: {e}")
            raise DataProviderError(f"Failed to cancel all orders: {e}")