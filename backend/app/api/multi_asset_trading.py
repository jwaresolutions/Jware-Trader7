"""
Multi-Asset Trading API endpoints for Week 16 implementation.
Supports stock, options, and cryptocurrency trading with asset-specific handling.
"""

import logging
from datetime import date
from decimal import Decimal
from typing import Dict, List, Optional

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel

from ..services.asset_management import AssetManagementService
from ..models.asset_types import (
    AssetType, OptionType, CryptoType, TradingSession,
    AssetInfoResponse, StockSearchRequest, OptionChainRequest,
    CryptoPairRequest, AssetValidationRequest, MarketDataRequest,
    AssetValidationResponse, MarketDataResponse
)
from ..core.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/multi-asset", tags=["multi-asset-trading"])

# Initialize service
asset_service = AssetManagementService()


# Stock Trading Endpoints
@router.get("/stocks/search", response_model=List[AssetInfoResponse])
async def search_stocks(
    query: str = Query(..., min_length=1, max_length=50),
    limit: int = Query(20, ge=1, le=100),
    exchanges: Optional[List[str]] = Query(None),
    sectors: Optional[List[str]] = Query(None),
    current_user = Depends(get_current_user)
):
    """
    Search for stocks by symbol or company name.
    
    Supports filtering by exchanges and sectors for refined results.
    """
    try:
        stocks = await asset_service.search_stocks(
            query=query,
            limit=limit,
            exchanges=exchanges,
            sectors=sectors
        )
        
        return [AssetInfoResponse.from_orm(stock) for stock in stocks]
        
    except Exception as e:
        logger.error(f"Stock search error: {e}")
        raise HTTPException(status_code=500, detail="Failed to search stocks")


@router.get("/stocks/{symbol}", response_model=AssetInfoResponse)
async def get_stock_info(
    symbol: str,
    current_user = Depends(get_current_user)
):
    """Get detailed information for a specific stock."""
    try:
        validation = await asset_service.validate_asset_for_trading(
            symbol=symbol,
            asset_type=AssetType.STOCK,
            quantity=Decimal("1"),  # Dummy quantity for info retrieval
            order_type="market",
            side="buy"
        )
        
        if not validation.valid and "not found" in validation.reasons[0]:
            raise HTTPException(status_code=404, detail=f"Stock {symbol} not found")
        
        # Get market data
        market_data = await asset_service.get_market_data([symbol], [AssetType.STOCK])
        
        if symbol.upper() not in market_data:
            raise HTTPException(status_code=404, detail=f"Market data for {symbol} not available")
        
        return market_data[symbol.upper()]
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Stock info error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get stock information")


# Options Trading Endpoints
@router.get("/options/chain", response_model=List[AssetInfoResponse])
async def get_option_chain(
    underlying_symbol: str = Query(..., min_length=1, max_length=20),
    expiration_date: Optional[date] = None,
    option_type: Optional[OptionType] = None,
    current_user = Depends(get_current_user)
):
    """
    Get option chain for an underlying stock symbol.
    
    Returns all available options with optional filtering by expiration and type.
    """
    try:
        options = await asset_service.get_option_chain(
            underlying_symbol=underlying_symbol,
            expiration_date=expiration_date,
            option_type=option_type
        )
        
        if not options:
            raise HTTPException(
                status_code=404, 
                detail=f"No options found for {underlying_symbol}"
            )
        
        return [AssetInfoResponse.from_orm(option) for option in options]
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Option chain error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get option chain")


@router.get("/options/expirations/{underlying_symbol}")
async def get_option_expirations(
    underlying_symbol: str,
    current_user = Depends(get_current_user)
):
    """Get available expiration dates for options on an underlying symbol."""
    try:
        options = await asset_service.get_option_chain(underlying_symbol)
        
        if not options:
            raise HTTPException(
                status_code=404,
                detail=f"No options found for {underlying_symbol}"
            )
        
        # Extract unique expiration dates
        expirations = sorted(list(set(
            option.expiration_date for option in options 
            if option.expiration_date
        )))
        
        return {
            "underlying_symbol": underlying_symbol.upper(),
            "expirations": expirations,
            "count": len(expirations)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Option expirations error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get option expirations")


# Cryptocurrency Trading Endpoints
@router.get("/crypto/pairs", response_model=List[AssetInfoResponse])
async def search_crypto_pairs(
    base_asset: Optional[str] = None,
    quote_asset: str = "USD",
    crypto_type: CryptoType = CryptoType.SPOT,
    limit: int = Query(50, ge=1, le=200),
    current_user = Depends(get_current_user)
):
    """
    Search for cryptocurrency trading pairs.
    
    Supports filtering by base asset, quote asset, and crypto type (spot/futures).
    """
    try:
        crypto_pairs = await asset_service.search_crypto_pairs(
            base_asset=base_asset,
            quote_asset=quote_asset,
            crypto_type=crypto_type,
            limit=limit
        )
        
        return [AssetInfoResponse.from_orm(pair) for pair in crypto_pairs]
        
    except Exception as e:
        logger.error(f"Crypto search error: {e}")
        raise HTTPException(status_code=500, detail="Failed to search crypto pairs")


@router.get("/crypto/popular")
async def get_popular_crypto(
    limit: int = Query(20, ge=1, le=100),
    current_user = Depends(get_current_user)
):
    """Get popular cryptocurrency pairs by trading volume."""
    try:
        # Get popular crypto pairs (BTC, ETH, etc.)
        popular_symbols = ["BTCUSD", "ETHUSD", "ADAUSD", "SOLUSD", "DOTUSD", 
                          "LINKUSD", "AVAXUSD", "MATICUSD", "ATOMUSD", "ALGOUSD"]
        
        crypto_pairs = await asset_service.search_crypto_pairs(
            quote_asset="USD",
            crypto_type=CryptoType.SPOT,
            limit=limit
        )
        
        # Filter to popular ones or return all if no popular found
        popular_pairs = [
            pair for pair in crypto_pairs 
            if any(symbol in pair.symbol for symbol in ["BTC", "ETH", "ADA", "SOL", "DOT"])
        ]
        
        if not popular_pairs:
            popular_pairs = crypto_pairs[:limit]
        
        return {
            "pairs": [AssetInfoResponse.from_orm(pair) for pair in popular_pairs[:limit]],
            "count": len(popular_pairs)
        }
        
    except Exception as e:
        logger.error(f"Popular crypto error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get popular crypto pairs")


# Asset Validation Endpoints
@router.post("/validate", response_model=AssetValidationResponse)
async def validate_asset_for_trading(
    request: AssetValidationRequest,
    current_user = Depends(get_current_user)
):
    """
    Validate if an asset can be traded with given parameters.
    
    Performs comprehensive validation including asset-specific rules,
    quantity limits, session compatibility, and risk checks.
    """
    try:
        validation = await asset_service.validate_asset_for_trading(
            symbol=request.symbol,
            asset_type=request.asset_type,
            quantity=request.quantity,
            order_type=request.order_type,
            side=request.side,
            session=request.session
        )
        
        return validation
        
    except Exception as e:
        logger.error(f"Asset validation error: {e}")
        raise HTTPException(status_code=500, detail="Failed to validate asset")


@router.get("/trading-rules/{asset_type}")
async def get_trading_rules(
    asset_type: AssetType,
    current_user = Depends(get_current_user)
):
    """Get trading rules and constraints for a specific asset type."""
    try:
        rules = asset_service.get_asset_trading_rules(asset_type)
        
        return {
            "asset_type": asset_type,
            "rules": rules,
            "description": f"Trading rules and constraints for {asset_type.value} assets"
        }
        
    except Exception as e:
        logger.error(f"Trading rules error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get trading rules")


# Market Data Endpoints
@router.post("/market-data", response_model=Dict[str, MarketDataResponse])
async def get_multi_asset_market_data(
    request: MarketDataRequest,
    current_user = Depends(get_current_user)
):
    """
    Get real-time market data for multiple assets across different types.
    
    Supports stocks, options, and cryptocurrency with unified response format.
    """
    try:
        market_data = await asset_service.get_market_data(
            symbols=request.symbols,
            asset_types=request.asset_types
        )
        
        if not market_data:
            raise HTTPException(status_code=404, detail="No market data found for requested symbols")
        
        return market_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Market data error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get market data")


@router.get("/market-data/{symbol}")
async def get_single_asset_market_data(
    symbol: str,
    asset_type: Optional[AssetType] = None,
    current_user = Depends(get_current_user)
):
    """Get real-time market data for a single asset."""
    try:
        asset_types = [asset_type] if asset_type else None
        market_data = await asset_service.get_market_data([symbol], asset_types)
        
        symbol_upper = symbol.upper()
        if symbol_upper not in market_data:
            raise HTTPException(status_code=404, detail=f"Market data not found for {symbol}")
        
        return market_data[symbol_upper]
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Single asset market data error: {e}")
        raise HTTPException(status_code=500, detail="Failed to get market data")


# Margin and Risk Endpoints
@router.post("/margin-requirement")
async def calculate_margin_requirement(
    symbol: str,
    asset_type: AssetType,
    quantity: float,
    price: float,
    side: str,
    current_user = Depends(get_current_user)
):
    """Calculate margin requirement for a potential trade."""
    try:
        from decimal import Decimal
        
        margin_req = await asset_service.calculate_margin_requirement(
            symbol=symbol,
            asset_type=asset_type,
            quantity=Decimal(str(quantity)),
            price=Decimal(str(price)),
            side=side
        )
        
        notional_value = quantity * price
        required_margin = float(margin_req) * notional_value
        
        return {
            "symbol": symbol.upper(),
            "asset_type": asset_type,
            "notional_value": notional_value,
            "margin_percentage": float(margin_req),
            "required_margin": required_margin,
            "buying_power_required": required_margin
        }
        
    except Exception as e:
        logger.error(f"Margin calculation error: {e}")
        raise HTTPException(status_code=500, detail="Failed to calculate margin requirement")


# Asset Information Endpoints
@router.get("/asset-types")
async def get_supported_asset_types(current_user = Depends(get_current_user)):
    """Get all supported asset types and their capabilities."""
    return {
        "supported_asset_types": [
            {
                "type": AssetType.STOCK,
                "name": "Stocks",
                "description": "Equity securities traded on major exchanges",
                "features": ["regular_hours", "extended_hours", "margin", "short_selling"],
                "sessions": ["regular", "pre_market", "after_hours"]
            },
            {
                "type": AssetType.OPTION,
                "name": "Options",
                "description": "Equity options contracts",
                "features": ["calls", "puts", "american_style", "expiration_based"],
                "sessions": ["regular"]
            },
            {
                "type": AssetType.CRYPTO,
                "name": "Cryptocurrency",
                "description": "Digital asset trading pairs",
                "features": ["24_7_trading", "spot", "futures", "high_volatility"],
                "sessions": ["regular", "extended"]
            }
        ],
        "total_types": 3
    }


@router.get("/exchanges")
async def get_supported_exchanges(current_user = Depends(get_current_user)):
    """Get list of supported exchanges by asset type."""
    return {
        "exchanges": {
            "stocks": ["NASDAQ", "NYSE", "ARCA", "BATS"],
            "options": ["CBOE", "ISE", "AMEX", "PHLX"],
            "crypto": ["COINBASE", "BINANCE", "KRAKEN", "GEMINI"]
        },
        "primary_data_providers": {
            "stocks": "Alpaca/Polygon",
            "options": "Alpaca",
            "crypto": "Alpaca/External APIs"
        }
    }