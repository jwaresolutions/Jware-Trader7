"""
Analyst Data API endpoints for Week 17 implementation.
Provides analyst rating data aggregation, consensus calculations, and performance tracking.
"""

import logging
from datetime import date, timedelta
from decimal import Decimal
from typing import Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel

from ..services.analyst_data_service import AnalystDataService
from ..models.analyst_data import (
    AnalystRating, AnalystRatingRequest, AnalystRatingResponse,
    ConsensusRatingResponse, RatingTrendAnalysis, PriceTargetAnalysis,
    AnalystPerformanceMetrics, RatingSummaryRequest
)
from ..core.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/analyst-data", tags=["analyst-data"])

# Initialize service
analyst_service = AnalystDataService()


# Analyst Ratings Endpoints
@router.get("/ratings/{symbol}", response_model=List[AnalystRatingResponse])
async def get_analyst_ratings(
    symbol: str,
    days_back: int = Query(90, ge=1, le=365, description="Days back to retrieve ratings"),
    limit: int = Query(50, ge=1, le=200, description="Maximum number of ratings to return"),
    current_user = Depends(get_current_user)
):
    """
    Get recent analyst ratings for a specific symbol.
    
    Returns detailed analyst ratings including firm names, price targets,
    and analyst commentary from the specified time period.
    """
    try:
        ratings = await analyst_service.get_analyst_ratings(
            symbol=symbol,
            days_back=days_back,
            limit=limit
        )
        
        if not ratings:
            raise HTTPException(
                status_code=404,
                detail=f"No analyst ratings found for {symbol.upper()}"
            )
        
        return ratings
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting analyst ratings for {symbol}: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve analyst ratings")


@router.post("/ratings", response_model=Dict[str, str])
async def add_analyst_rating(
    request: AnalystRatingRequest,
    current_user = Depends(get_current_user)
):
    """
    Add a new analyst rating to the system.
    
    Creates a new analyst rating record and updates consensus calculations.
    """
    try:
        rating_id = await analyst_service.add_analyst_rating(
            symbol=request.symbol,
            analyst_id=request.analyst_id,
            rating=request.rating,
            price_target=request.price_target,
            headline=request.headline,
            summary=request.summary,
            rating_date=request.rating_date
        )
        
        if not rating_id:
            raise HTTPException(status_code=400, detail="Failed to create analyst rating")
        
        return {
            "message": f"Analyst rating created successfully for {request.symbol}",
            "rating_id": str(rating_id)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error adding analyst rating: {e}")
        raise HTTPException(status_code=500, detail="Failed to add analyst rating")


# Consensus Ratings Endpoints
@router.get("/consensus/{symbol}", response_model=ConsensusRatingResponse)
async def get_consensus_rating(
    symbol: str,
    current_user = Depends(get_current_user)
):
    """
    Get consensus analyst rating for a symbol.
    
    Returns aggregated analyst opinion including rating distribution,
    consensus score, and price target statistics.
    """
    try:
        consensus = await analyst_service.calculate_consensus_rating(symbol)
        
        if not consensus:
            raise HTTPException(
                status_code=404,
                detail=f"No consensus data available for {symbol.upper()}"
            )
        
        return consensus
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting consensus rating for {symbol}: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve consensus rating")


@router.post("/consensus/batch", response_model=Dict[str, ConsensusRatingResponse])
async def get_batch_consensus_ratings(
    request: RatingSummaryRequest,
    current_user = Depends(get_current_user)
):
    """
    Get consensus ratings for multiple symbols.
    
    Efficiently retrieves consensus data for up to 50 symbols at once.
    """
    try:
        if len(request.symbols) > 50:
            raise HTTPException(
                status_code=400,
                detail="Maximum 50 symbols allowed per batch request"
            )
        
        consensus_ratings = {}
        for symbol in request.symbols:
            consensus = await analyst_service.calculate_consensus_rating(symbol)
            if consensus:
                consensus_ratings[symbol.upper()] = consensus
        
        return consensus_ratings
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting batch consensus ratings: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve batch consensus ratings")


# Rating Trends and Analysis
@router.get("/trends/{symbol}", response_model=RatingTrendAnalysis)
async def analyze_rating_trends(
    symbol: str,
    days_back: int = Query(90, ge=30, le=365, description="Analysis period in days"),
    current_user = Depends(get_current_user)
):
    """
    Analyze rating trends and changes for a symbol.
    
    Provides trend analysis including upgrade/downgrade counts,
    trend direction, and recent rating changes.
    """
    try:
        trend_analysis = await analyst_service.analyze_rating_trends(
            symbol=symbol,
            days_back=days_back
        )
        
        if not trend_analysis:
            raise HTTPException(
                status_code=404,
                detail=f"No trend data available for {symbol.upper()}"
            )
        
        return trend_analysis
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error analyzing trends for {symbol}: {e}")
        raise HTTPException(status_code=500, detail="Failed to analyze rating trends")


@router.get("/price-targets/{symbol}", response_model=PriceTargetAnalysis)
async def analyze_price_targets(
    symbol: str,
    current_price: Optional[float] = Query(None, description="Current stock price for upside calculation"),
    current_user = Depends(get_current_user)
):
    """
    Analyze analyst price targets for a symbol.
    
    Provides comprehensive price target analysis including average/median targets,
    upside potential, and target distribution statistics.
    """
    try:
        # If current price not provided, we'll need to fetch it
        if current_price is None:
            # TODO: Fetch current price from market data service
            current_price = 100.0  # Mock price for demo
        
        price_analysis = await analyst_service.analyze_price_targets(
            symbol=symbol,
            current_price=Decimal(str(current_price))
        )
        
        if not price_analysis:
            raise HTTPException(
                status_code=404,
                detail=f"No price target data available for {symbol.upper()}"
            )
        
        return price_analysis
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error analyzing price targets for {symbol}: {e}")
        raise HTTPException(status_code=500, detail="Failed to analyze price targets")


# Analyst Performance Endpoints
@router.get("/analysts/top-performers", response_model=List[AnalystPerformanceMetrics])
async def get_top_performing_analysts(
    limit: int = Query(20, ge=1, le=100, description="Number of top analysts to return"),
    sector: Optional[str] = Query(None, description="Filter by sector"),
    current_user = Depends(get_current_user)
):
    """
    Get top performing analysts ranked by accuracy.
    
    Returns analysts with highest accuracy scores and comprehensive
    performance metrics including success rates and activity levels.
    """
    try:
        top_analysts = await analyst_service.get_top_performing_analysts(
            limit=limit,
            sector=sector
        )
        
        return top_analysts
        
    except Exception as e:
        logger.error(f"Error getting top analysts: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve top analysts")


# Rating Distribution and Statistics
@router.get("/statistics/rating-distribution")
async def get_rating_distribution(
    symbols: List[str] = Query(..., description="List of symbols to analyze"),
    current_user = Depends(get_current_user)
):
    """
    Get rating distribution statistics across multiple symbols.
    
    Provides market-wide or portfolio-level rating distribution analysis.
    """
    try:
        if len(symbols) > 100:
            raise HTTPException(
                status_code=400,
                detail="Maximum 100 symbols allowed"
            )
        
        distribution_stats = {}
        overall_distribution = {
            "strong_buy": 0,
            "buy": 0,
            "hold": 0,
            "sell": 0,
            "strong_sell": 0,
            "total": 0
        }
        
        for symbol in symbols:
            consensus = await analyst_service.calculate_consensus_rating(symbol)
            if consensus:
                distribution_stats[symbol.upper()] = {
                    "strong_buy": consensus.strong_buy_count,
                    "buy": consensus.buy_count,
                    "hold": consensus.hold_count,
                    "sell": consensus.sell_count,
                    "strong_sell": consensus.strong_sell_count,
                    "total": consensus.total_ratings,
                    "consensus_rating": consensus.consensus_rating
                }
                
                # Add to overall distribution
                overall_distribution["strong_buy"] += consensus.strong_buy_count
                overall_distribution["buy"] += consensus.buy_count
                overall_distribution["hold"] += consensus.hold_count
                overall_distribution["sell"] += consensus.sell_count
                overall_distribution["strong_sell"] += consensus.strong_sell_count
                overall_distribution["total"] += consensus.total_ratings
        
        return {
            "individual_distributions": distribution_stats,
            "overall_distribution": overall_distribution,
            "analysis_date": date.today().isoformat(),
            "symbols_analyzed": len(distribution_stats)
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting rating distribution: {e}")
        raise HTTPException(status_code=500, detail="Failed to get rating distribution")


@router.get("/statistics/price-target-summary")
async def get_price_target_summary(
    symbols: List[str] = Query(..., description="List of symbols to analyze"),
    current_user = Depends(get_current_user)
):
    """
    Get price target summary statistics across multiple symbols.
    
    Provides aggregated price target analysis for portfolio or watchlist.
    """
    try:
        if len(symbols) > 50:
            raise HTTPException(
                status_code=400,
                detail="Maximum 50 symbols allowed for price target analysis"
            )
        
        summary_stats = {}
        overall_stats = {
            "total_symbols": 0,
            "symbols_with_targets": 0,
            "average_upside": 0.0,
            "median_upside": 0.0,
            "bullish_targets": 0,  # Targets above current price
            "bearish_targets": 0   # Targets below current price
        }
        
        upsides = []
        
        for symbol in symbols:
            # TODO: Get current price from market data
            current_price = Decimal("100.0")  # Mock price
            
            price_analysis = await analyst_service.analyze_price_targets(symbol, current_price)
            if price_analysis:
                summary_stats[symbol.upper()] = {
                    "average_target": float(price_analysis.average_price_target),
                    "median_target": float(price_analysis.median_price_target),
                    "upside_to_average": float(price_analysis.upside_to_average),
                    "upside_to_median": float(price_analysis.upside_to_median),
                    "targets_above_current": price_analysis.targets_above_current,
                    "targets_below_current": price_analysis.targets_below_current
                }
                
                overall_stats["symbols_with_targets"] += 1
                upsides.append(float(price_analysis.upside_to_average))
                
                if price_analysis.upside_to_average > 0:
                    overall_stats["bullish_targets"] += 1
                else:
                    overall_stats["bearish_targets"] += 1
        
        overall_stats["total_symbols"] = len(symbols)
        if upsides:
            overall_stats["average_upside"] = sum(upsides) / len(upsides)
            overall_stats["median_upside"] = sorted(upsides)[len(upsides) // 2]
        
        return {
            "individual_summaries": summary_stats,
            "overall_statistics": overall_stats,
            "analysis_date": date.today().isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting price target summary: {e}")
        raise HTTPException(status_code=500, detail="Failed to get price target summary")


# Data Health and Coverage Endpoints
@router.get("/coverage/summary")
async def get_coverage_summary(
    current_user = Depends(get_current_user)
):
    """
    Get summary of analyst coverage and data health.
    
    Provides overview of data coverage, freshness, and system health metrics.
    """
    try:
        # TODO: Implement actual coverage analysis
        coverage_summary = {
            "total_symbols_covered": 2500,
            "symbols_with_recent_ratings": 1800,
            "total_analyst_firms": 50,
            "active_analysts": 1200,
            "ratings_last_30_days": 450,
            "price_targets_last_30_days": 280,
            "data_freshness": {
                "ratings_updated_today": 25,
                "consensus_updated_today": 150,
                "oldest_rating_days": 180,
                "average_rating_age_days": 45
            },
            "coverage_by_sector": {
                "Technology": 450,
                "Healthcare": 320,
                "Financial": 280,
                "Energy": 180,
                "Consumer": 220,
                "Other": 250
            }
        }
        
        return coverage_summary
        
    except Exception as e:
        logger.error(f"Error getting coverage summary: {e}")
        raise HTTPException(status_code=500, detail="Failed to get coverage summary")


# Rating Changes and Alerts
@router.get("/alerts/recent-changes")
async def get_recent_rating_changes(
    days_back: int = Query(7, ge=1, le=30, description="Days back to check for changes"),
    rating_change_type: Optional[str] = Query(None, regex="^(upgrade|downgrade|initiate)$"),
    limit: int = Query(50, ge=1, le=200),
    current_user = Depends(get_current_user)
):
    """
    Get recent rating changes and alerts.
    
    Returns recent analyst rating upgrades, downgrades, and initiations
    for monitoring and alert purposes.
    """
    try:
        # TODO: Implement actual recent changes query
        recent_changes = [
            {
                "symbol": "AAPL",
                "analyst_name": "John Smith",
                "firm_name": "Goldman Sachs",
                "change_type": "upgrade",
                "old_rating": "hold",
                "new_rating": "buy",
                "price_target": 175.00,
                "date": "2024-03-15",
                "headline": "Strong iPhone sales drive upgrade"
            },
            {
                "symbol": "MSFT",
                "analyst_name": "Jane Doe",
                "firm_name": "Morgan Stanley",
                "change_type": "downgrade",
                "old_rating": "buy",
                "new_rating": "hold",
                "price_target": 300.00,
                "date": "2024-03-14",
                "headline": "Cloud growth concerns"
            }
        ]
        
        # Filter by change type if specified
        if rating_change_type:
            recent_changes = [
                change for change in recent_changes 
                if change["change_type"] == rating_change_type
            ]
        
        return {
            "recent_changes": recent_changes[:limit],
            "total_changes": len(recent_changes),
            "period_days": days_back,
            "last_updated": date.today().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error getting recent changes: {e}")
        raise HTTPException(status_code=500, detail="Failed to get recent rating changes")