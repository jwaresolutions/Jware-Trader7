"""
Abstract base classes for data providers in the trading system.

This module defines the interfaces that all data providers must implement,
ensuring consistency across different market data sources and trading APIs.
"""

from abc import ABC, abstractmethod
from datetime import datetime
from typing import List, Optional, Dict, Any, Union
from decimal import Decimal

from pydantic import BaseModel, ConfigDict
from ..models.enums import AssetType, OrderSide, OrderType, OrderStatus, Timeframe


class Quote(BaseModel):
    """Standardized quote data model."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    symbol: str
    timestamp: datetime
    bid: Decimal
    ask: Decimal
    bid_size: Optional[int] = None
    ask_size: Optional[int] = None
    exchange: Optional[str] = None
    asset_type: AssetType = AssetType.STOCK


class Bar(BaseModel):
    """Standardized OHLCV bar data model."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    symbol: str
    timestamp: datetime
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int
    vwap: Optional[Decimal] = None
    trade_count: Optional[int] = None
    exchange: Optional[str] = None
    asset_type: AssetType = AssetType.STOCK
    timeframe: Timeframe = Timeframe.ONE_MINUTE


class Trade(BaseModel):
    """Standardized trade data model."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    symbol: str
    timestamp: datetime
    price: Decimal
    size: int
    exchange: Optional[str] = None
    conditions: Optional[List[str]] = None
    asset_type: AssetType = AssetType.STOCK


class Position(BaseModel):
    """Standardized position data model."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    symbol: str
    qty: Decimal
    market_value: Decimal
    cost_basis: Decimal
    unrealized_pl: Decimal
    unrealized_plpc: Decimal
    current_price: Decimal
    lastday_price: Decimal
    change_today: Decimal
    asset_type: AssetType = AssetType.STOCK
    side: OrderSide


class Order(BaseModel):
    """Standardized order data model."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    id: str
    symbol: str
    qty: Decimal
    filled_qty: Decimal
    order_type: OrderType
    side: OrderSide
    status: OrderStatus
    submitted_at: datetime
    filled_at: Optional[datetime] = None
    limit_price: Optional[Decimal] = None
    stop_price: Optional[Decimal] = None
    avg_fill_price: Optional[Decimal] = None
    asset_type: AssetType = AssetType.STOCK


class Account(BaseModel):
    """Standardized account data model."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    id: str
    equity: Decimal
    cash: Decimal
    buying_power: Decimal
    day_trade_buying_power: Decimal
    portfolio_value: Decimal
    last_equity: Decimal
    currency: str = "USD"


class DataProviderError(Exception):
    """Base exception for data provider errors."""
    pass


class AuthenticationError(DataProviderError):
    """Raised when authentication fails."""
    pass


class RateLimitError(DataProviderError):
    """Raised when rate limits are exceeded."""
    pass


class MarketDataProviderBase(ABC):
    """
    Abstract base class for market data providers.
    
    All market data providers must implement these methods to ensure
    consistent interfaces across different data sources.
    """
    
    def __init__(self, api_key: str, secret_key: Optional[str] = None, 
                 base_url: Optional[str] = None, **kwargs):
        """
        Initialize the market data provider.
        
        Args:
            api_key: API key for authentication
            secret_key: Secret key for authentication (if required)
            base_url: Base URL for the API (if customizable)
            **kwargs: Additional provider-specific configuration
        """
        self.api_key = api_key
        self.secret_key = secret_key
        self.base_url = base_url
        self.config = kwargs
    
    @abstractmethod
    async def get_quote(self, symbol: str, asof: Optional[datetime] = None) -> Quote:
        """
        Get the latest quote for a symbol.
        
        Args:
            symbol: The symbol to get quote for
            asof: Get quote as of specific time (if supported)
            
        Returns:
            Quote object with bid/ask data
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_quotes(self, symbols: List[str], 
                        asof: Optional[datetime] = None) -> List[Quote]:
        """
        Get the latest quotes for multiple symbols.
        
        Args:
            symbols: List of symbols to get quotes for
            asof: Get quotes as of specific time (if supported)
            
        Returns:
            List of Quote objects
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_bars(self, symbol: str, timeframe: Timeframe,
                      start: datetime, end: Optional[datetime] = None,
                      limit: Optional[int] = None) -> List[Bar]:
        """
        Get historical bars for a symbol.
        
        Args:
            symbol: The symbol to get bars for
            timeframe: The timeframe for the bars
            start: Start date/time
            end: End date/time (if None, uses current time)
            limit: Maximum number of bars to return
            
        Returns:
            List of Bar objects
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_trades(self, symbol: str, start: datetime,
                        end: Optional[datetime] = None,
                        limit: Optional[int] = None) -> List[Trade]:
        """
        Get trade data for a symbol.
        
        Args:
            symbol: The symbol to get trades for
            start: Start date/time
            end: End date/time (if None, uses current time)
            limit: Maximum number of trades to return
            
        Returns:
            List of Trade objects
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_market_status(self) -> Dict[str, Any]:
        """
        Get current market status.
        
        Returns:
            Dictionary with market status information
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def search_symbols(self, query: str, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        """
        Search for symbols matching a query.
        
        Args:
            query: Search query
            limit: Maximum number of results
            
        Returns:
            List of symbol information dictionaries
            
        Raises:
            DataProviderError: If the request fails
        """
        pass


class TradingProviderBase(ABC):
    """
    Abstract base class for trading providers.
    
    All trading providers must implement these methods to ensure
    consistent interfaces across different brokers.
    """
    
    def __init__(self, api_key: str, secret_key: str, 
                 base_url: Optional[str] = None, paper: bool = True, **kwargs):
        """
        Initialize the trading provider.
        
        Args:
            api_key: API key for authentication
            secret_key: Secret key for authentication
            base_url: Base URL for the API (if customizable)
            paper: Whether to use paper trading mode
            **kwargs: Additional provider-specific configuration
        """
        self.api_key = api_key
        self.secret_key = secret_key
        self.base_url = base_url
        self.paper = paper
        self.config = kwargs
    
    @abstractmethod
    async def get_account(self) -> Account:
        """
        Get account information.
        
        Returns:
            Account object with account details
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_positions(self) -> List[Position]:
        """
        Get all current positions.
        
        Returns:
            List of Position objects
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_position(self, symbol: str) -> Optional[Position]:
        """
        Get position for a specific symbol.
        
        Args:
            symbol: The symbol to get position for
            
        Returns:
            Position object if position exists, None otherwise
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def place_order(self, symbol: str, qty: Union[int, Decimal], 
                         side: OrderSide, order_type: OrderType,
                         limit_price: Optional[Decimal] = None,
                         stop_price: Optional[Decimal] = None,
                         time_in_force: str = "day") -> Order:
        """
        Place a new order.
        
        Args:
            symbol: Symbol to trade
            qty: Quantity to trade
            side: Buy or sell
            order_type: Type of order
            limit_price: Limit price (for limit orders)
            stop_price: Stop price (for stop orders)
            time_in_force: Time in force (day, gtc, etc.)
            
        Returns:
            Order object with order details
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_orders(self, status: Optional[OrderStatus] = None,
                        limit: Optional[int] = None) -> List[Order]:
        """
        Get orders.
        
        Args:
            status: Filter by order status
            limit: Maximum number of orders to return
            
        Returns:
            List of Order objects
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def get_order(self, order_id: str) -> Order:
        """
        Get a specific order by ID.
        
        Args:
            order_id: Order ID to retrieve
            
        Returns:
            Order object
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def cancel_order(self, order_id: str) -> bool:
        """
        Cancel an order.
        
        Args:
            order_id: Order ID to cancel
            
        Returns:
            True if successfully cancelled
            
        Raises:
            DataProviderError: If the request fails
        """
        pass
    
    @abstractmethod
    async def cancel_all_orders(self) -> bool:
        """
        Cancel all open orders.
        
        Returns:
            True if successfully cancelled all orders
            
        Raises:
            DataProviderError: If the request fails
        """
        pass


class CombinedProviderBase(MarketDataProviderBase, TradingProviderBase):
    """
    Abstract base class for providers that support both market data and trading.
    
    This class combines both interfaces for providers like Alpaca that
    offer both market data and trading capabilities.
    """
    
    def __init__(self, api_key: str, secret_key: str, 
                 base_url: Optional[str] = None, paper: bool = True, **kwargs):
        """
        Initialize the combined provider.
        
        Args:
            api_key: API key for authentication
            secret_key: Secret key for authentication
            base_url: Base URL for the API (if customizable)
            paper: Whether to use paper trading mode
            **kwargs: Additional provider-specific configuration
        """
        # Initialize both parent classes
        MarketDataProviderBase.__init__(self, api_key, secret_key, base_url, **kwargs)
        TradingProviderBase.__init__(self, api_key, secret_key, base_url, paper, **kwargs)