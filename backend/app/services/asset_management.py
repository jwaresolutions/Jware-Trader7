"""
Asset Management Service for Multi-Asset Trading Support.
Handles stock, options, and cryptocurrency trading with asset-specific validation.
"""

import logging
from datetime import datetime, timezone, date
from decimal import Decimal
from typing import Dict, List, Optional, Tuple, Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import selectinload

from ..models.asset_types import (
    AssetInfo, AssetType, OptionType, CryptoType, TradingSession,
    AssetValidationResponse, MarketDataResponse
)
from ..core.database import get_async_session


logger = logging.getLogger(__name__)


class AssetManagementService:
    """
    Service for managing multi-asset trading operations.
    Provides asset validation, market data, and trading rules.
    """
    
    # Asset-specific trading rules
    ASSET_RULES = {
        AssetType.STOCK: {
            "min_price": Decimal("0.01"),
            "max_price": Decimal("10000.00"),
            "default_tick_size": Decimal("0.01"),
            "default_lot_size": Decimal("1"),
            "supported_sessions": [TradingSession.REGULAR, TradingSession.PRE_MARKET, TradingSession.AFTER_HOURS],
            "margin_requirement": Decimal("0.25"),  # 25% margin
            "day_trading_buying_power": 4.0  # 4:1 leverage for day trading
        },
        AssetType.OPTION: {
            "min_price": Decimal("0.01"),
            "max_price": Decimal("1000.00"),
            "default_tick_size": Decimal("0.01"),
            "default_lot_size": Decimal("1"),  # 1 contract = 100 shares
            "supported_sessions": [TradingSession.REGULAR],
            "margin_requirement": Decimal("1.00"),  # 100% margin (cash only)
            "expiration_buffer_days": 1  # Don't trade options expiring within 1 day
        },
        AssetType.CRYPTO: {
            "min_price": Decimal("0.00000001"),
            "max_price": Decimal("1000000.00"),
            "default_tick_size": Decimal("0.00000001"),
            "default_lot_size": Decimal("0.00000001"),
            "supported_sessions": [TradingSession.REGULAR, TradingSession.EXTENDED],  # 24/7 trading
            "margin_requirement": Decimal("0.50"),  # 50% margin
            "volatility_multiplier": 2.0  # Higher volatility adjustments
        }
    }
    
    async def validate_asset_for_trading(
        self,
        symbol: str,
        asset_type: AssetType,
        quantity: Decimal,
        order_type: str,
        side: str,
        session: TradingSession = TradingSession.REGULAR
    ) -> AssetValidationResponse:
        """
        Validate if an asset can be traded with given parameters.
        
        Args:
            symbol: Asset symbol
            asset_type: Type of asset (stock, option, crypto)
            quantity: Quantity to trade
            order_type: Order type (market, limit, etc.)
            side: Buy or sell
            session: Trading session
            
        Returns:
            Validation response with details
        """
        async with get_async_session() as session_db:
            try:
                # Get asset information
                asset_info = await self._get_asset_info(session_db, symbol, asset_type)
                
                # Basic validation
                validation_result = AssetValidationResponse(
                    valid=True,
                    symbol=symbol,
                    asset_type=asset_type,
                    tradable=asset_info.tradable if asset_info else False,
                    reasons=[]
                )
                
                if not asset_info:
                    validation_result.valid = False
                    validation_result.reasons.append(f"Asset {symbol} not found")
                    return validation_result
                
                if not asset_info.tradable:
                    validation_result.valid = False
                    validation_result.reasons.append(f"Asset {symbol} is not tradable")
                
                # Asset-specific validation
                asset_rules = self.ASSET_RULES.get(asset_type, {})
                
                # Quantity validation
                min_quantity = asset_info.min_order_size or asset_rules.get("default_lot_size", Decimal("1"))
                max_quantity = asset_info.max_order_size
                
                if quantity < min_quantity:
                    validation_result.valid = False
                    validation_result.reasons.append(f"Quantity {quantity} below minimum {min_quantity}")
                
                if max_quantity and quantity > max_quantity:
                    validation_result.valid = False
                    validation_result.reasons.append(f"Quantity {quantity} above maximum {max_quantity}")
                
                # Session validation
                supported_sessions = asset_rules.get("supported_sessions", [TradingSession.REGULAR])
                if session not in supported_sessions:
                    validation_result.valid = False
                    validation_result.reasons.append(f"Trading session {session} not supported for {asset_type}")
                
                # Asset-specific validations
                if asset_type == AssetType.OPTION:
                    validation_result = await self._validate_option_trading(
                        session_db, asset_info, validation_result, side
                    )
                elif asset_type == AssetType.CRYPTO:
                    validation_result = await self._validate_crypto_trading(
                        session_db, asset_info, validation_result, quantity
                    )
                elif asset_type == AssetType.STOCK:
                    validation_result = await self._validate_stock_trading(
                        session_db, asset_info, validation_result, side, session
                    )
                
                # Set response fields
                validation_result.min_quantity = min_quantity
                validation_result.max_quantity = max_quantity
                validation_result.tick_size = asset_info.tick_size
                validation_result.lot_size = asset_info.lot_size
                validation_result.supported_sessions = supported_sessions
                validation_result.marginable = asset_info.marginable
                validation_result.shortable = asset_info.shortable
                validation_result.session_tradable = session in supported_sessions
                
                # Add market data
                validation_result.market_data = {
                    "last_price": float(asset_info.last_price) if asset_info.last_price else None,
                    "bid_price": float(asset_info.bid_price) if asset_info.bid_price else None,
                    "ask_price": float(asset_info.ask_price) if asset_info.ask_price else None,
                    "volume": float(asset_info.volume) if asset_info.volume else None
                }
                
                return validation_result
                
            except Exception as e:
                logger.error(f"Asset validation error for {symbol}: {e}")
                return AssetValidationResponse(
                    valid=False,
                    symbol=symbol,
                    asset_type=asset_type,
                    tradable=False,
                    reasons=[f"Validation error: {str(e)}"]
                )
    
    async def search_stocks(
        self,
        query: str,
        limit: int = 20,
        exchanges: Optional[List[str]] = None,
        sectors: Optional[List[str]] = None
    ) -> List[AssetInfo]:
        """Search for stocks by symbol or name."""
        async with get_async_session() as session:
            try:
                query_filter = select(AssetInfo).where(
                    and_(
                        AssetInfo.asset_type == AssetType.STOCK,
                        or_(
                            AssetInfo.symbol.ilike(f"%{query.upper()}%"),
                            AssetInfo.name.ilike(f"%{query}%")
                        ),
                        AssetInfo.tradable == True
                    )
                )
                
                if exchanges:
                    query_filter = query_filter.where(AssetInfo.exchange.in_(exchanges))
                
                if sectors:
                    query_filter = query_filter.where(AssetInfo.sector.in_(sectors))
                
                query_filter = query_filter.limit(limit)
                
                result = await session.execute(query_filter)
                return list(result.scalars().all())
                
            except Exception as e:
                logger.error(f"Stock search error: {e}")
                return []
    
    async def get_option_chain(
        self,
        underlying_symbol: str,
        expiration_date: Optional[date] = None,
        option_type: Optional[OptionType] = None
    ) -> List[AssetInfo]:
        """Get option chain for an underlying symbol."""
        async with get_async_session() as session:
            try:
                query_filter = select(AssetInfo).where(
                    and_(
                        AssetInfo.asset_type == AssetType.OPTION,
                        AssetInfo.underlying_symbol == underlying_symbol.upper(),
                        AssetInfo.tradable == True
                    )
                )
                
                if expiration_date:
                    query_filter = query_filter.where(AssetInfo.expiration_date == expiration_date)
                
                if option_type:
                    query_filter = query_filter.where(AssetInfo.option_type == option_type)
                
                # Order by expiration date and strike price
                query_filter = query_filter.order_by(
                    AssetInfo.expiration_date,
                    AssetInfo.option_type,
                    AssetInfo.strike_price
                )
                
                result = await session.execute(query_filter)
                return list(result.scalars().all())
                
            except Exception as e:
                logger.error(f"Option chain error: {e}")
                return []
    
    async def search_crypto_pairs(
        self,
        base_asset: Optional[str] = None,
        quote_asset: str = "USD",
        crypto_type: CryptoType = CryptoType.SPOT,
        limit: int = 50
    ) -> List[AssetInfo]:
        """Search for cryptocurrency trading pairs."""
        async with get_async_session() as session:
            try:
                query_filter = select(AssetInfo).where(
                    and_(
                        AssetInfo.asset_type == AssetType.CRYPTO,
                        AssetInfo.crypto_type == crypto_type,
                        AssetInfo.tradable == True
                    )
                )
                
                if base_asset:
                    query_filter = query_filter.where(AssetInfo.base_asset == base_asset.upper())
                
                if quote_asset:
                    query_filter = query_filter.where(AssetInfo.quote_asset == quote_asset.upper())
                
                query_filter = query_filter.limit(limit)
                
                result = await session.execute(query_filter)
                return list(result.scalars().all())
                
            except Exception as e:
                logger.error(f"Crypto search error: {e}")
                return []
    
    async def get_market_data(
        self,
        symbols: List[str],
        asset_types: Optional[List[AssetType]] = None
    ) -> Dict[str, MarketDataResponse]:
        """Get real-time market data for multiple symbols."""
        async with get_async_session() as session:
            try:
                query_filter = select(AssetInfo).where(
                    AssetInfo.symbol.in_([s.upper() for s in symbols])
                )
                
                if asset_types:
                    query_filter = query_filter.where(AssetInfo.asset_type.in_(asset_types))
                
                result = await session.execute(query_filter)
                assets = result.scalars().all()
                
                market_data = {}
                for asset in assets:
                    market_data[asset.symbol] = MarketDataResponse(
                        symbol=asset.symbol,
                        asset_type=asset.asset_type,
                        last_price=asset.last_price,
                        bid_price=asset.bid_price,
                        ask_price=asset.ask_price,
                        volume=asset.volume,
                        timestamp=datetime.now(timezone.utc),
                        open_price=asset.open_price,
                        high_price=asset.high_price,
                        low_price=asset.low_price,
                        prev_close=asset.prev_close,
                        change=asset.change,
                        change_percent=asset.change_percent
                    )
                
                return market_data
                
            except Exception as e:
                logger.error(f"Market data error: {e}")
                return {}
    
    async def _get_asset_info(
        self,
        session: AsyncSession,
        symbol: str,
        asset_type: AssetType
    ) -> Optional[AssetInfo]:
        """Get asset information from database."""
        result = await session.execute(
            select(AssetInfo).where(
                and_(
                    AssetInfo.symbol == symbol.upper(),
                    AssetInfo.asset_type == asset_type
                )
            )
        )
        return result.scalar_one_or_none()
    
    async def _validate_option_trading(
        self,
        session: AsyncSession,
        asset_info: AssetInfo,
        validation_result: AssetValidationResponse,
        side: str
    ) -> AssetValidationResponse:
        """Validate option-specific trading rules."""
        if not asset_info.expiration_date:
            validation_result.valid = False
            validation_result.reasons.append("Option missing expiration date")
            return validation_result
        
        # Check if option is expiring soon
        days_to_expiry = (asset_info.expiration_date - date.today()).days
        if days_to_expiry <= self.ASSET_RULES[AssetType.OPTION]["expiration_buffer_days"]:
            validation_result.valid = False
            validation_result.reasons.append(f"Option expires in {days_to_expiry} days")
        
        # Check if underlying is tradable
        if asset_info.underlying_symbol:
            underlying_result = await session.execute(
                select(AssetInfo).where(
                    and_(
                        AssetInfo.symbol == asset_info.underlying_symbol,
                        AssetInfo.asset_type == AssetType.STOCK
                    )
                )
            )
            underlying = underlying_result.scalar_one_or_none()
            if not underlying or not underlying.tradable:
                validation_result.valid = False
                validation_result.reasons.append("Underlying asset not tradable")
        
        return validation_result
    
    async def _validate_crypto_trading(
        self,
        session: AsyncSession,
        asset_info: AssetInfo,
        validation_result: AssetValidationResponse,
        quantity: Decimal
    ) -> AssetValidationResponse:
        """Validate cryptocurrency-specific trading rules."""
        # Check minimum notional value (e.g., $10 minimum)
        if asset_info.last_price:
            notional_value = quantity * asset_info.last_price
            min_notional = Decimal("10.00")  # $10 minimum
            
            if notional_value < min_notional:
                validation_result.valid = False
                validation_result.reasons.append(f"Order value ${notional_value} below minimum ${min_notional}")
        
        # Check if base and quote assets are valid
        if not asset_info.base_asset or not asset_info.quote_asset:
            validation_result.valid = False
            validation_result.reasons.append("Missing base or quote asset information")
        
        return validation_result
    
    async def _validate_stock_trading(
        self,
        session: AsyncSession,
        asset_info: AssetInfo,
        validation_result: AssetValidationResponse,
        side: str,
        trading_session: TradingSession
    ) -> AssetValidationResponse:
        """Validate stock-specific trading rules."""
        # Check if stock can be shorted
        if side.lower() == "sell" and not asset_info.shortable:
            validation_result.valid = False
            validation_result.reasons.append("Stock is not shortable")
        
        # Check market cap restrictions (penny stocks)
        if asset_info.market_cap and asset_info.market_cap < Decimal("300000000"):  # $300M
            validation_result.reasons.append("Warning: Small cap stock - higher risk")
        
        # Check price restrictions
        if asset_info.last_price and asset_info.last_price < Decimal("5.00"):
            validation_result.reasons.append("Warning: Low-priced stock - higher volatility")
        
        return validation_result
    
    def get_asset_trading_rules(self, asset_type: AssetType) -> Dict[str, Any]:
        """Get trading rules for a specific asset type."""
        return self.ASSET_RULES.get(asset_type, {})
    
    async def calculate_margin_requirement(
        self,
        symbol: str,
        asset_type: AssetType,
        quantity: Decimal,
        price: Decimal,
        side: str
    ) -> Decimal:
        """Calculate margin requirement for a trade."""
        async with get_async_session() as session:
            try:
                asset_info = await self._get_asset_info(session, symbol, asset_type)
                if not asset_info:
                    return Decimal("1.0")  # 100% margin if asset not found
                
                asset_rules = self.ASSET_RULES.get(asset_type, {})
                base_margin = asset_rules.get("margin_requirement", Decimal("1.0"))
                
                # Adjust margin based on volatility and other factors
                notional_value = quantity * price
                
                if asset_type == AssetType.CRYPTO:
                    # Higher margin for crypto due to volatility
                    volatility_multiplier = asset_rules.get("volatility_multiplier", 1.0)
                    return base_margin * Decimal(str(volatility_multiplier))
                
                elif asset_type == AssetType.OPTION:
                    # Options require full cash
                    return Decimal("1.0")
                
                else:  # STOCK
                    # Standard margin for stocks
                    if not asset_info.marginable:
                        return Decimal("1.0")  # Cash only
                    
                    # Reduce margin for large, liquid stocks
                    if asset_info.market_cap and asset_info.market_cap > Decimal("10000000000"):  # $10B+
                        return base_margin * Decimal("0.8")  # 20% margin for large caps
                    
                    return base_margin
                    
            except Exception as e:
                logger.error(f"Margin calculation error: {e}")
                return Decimal("1.0")  # Conservative default