"""
Analyst Data Service for Week 17 implementation.
Handles analyst rating data aggregation, consensus calculations, and performance tracking.
"""

import logging
from datetime import datetime, timezone, date, timedelta
from decimal import Decimal
from typing import Dict, List, Optional, Tuple
from uuid import UUID
from statistics import mean, median

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func, desc, asc
from sqlalchemy.orm import selectinload

from ..models.analyst_data import (
    AnalystFirm, Analyst, AnalystRatingRecord, ConsensusRating,
    RatingHistory, AnalystRating, RatingChange,
    AnalystRatingResponse, ConsensusRatingResponse, RatingTrendAnalysis,
    PriceTargetAnalysis, AnalystPerformanceMetrics
)
from ..core.database import get_async_session

logger = logging.getLogger(__name__)


class AnalystDataService:
    """
    Service for managing analyst data aggregation and consensus calculations.
    Provides comprehensive analyst rating analysis and performance tracking.
    """
    
    # Rating scoring system
    RATING_SCORES = {
        AnalystRating.STRONG_BUY: 1.0,
        AnalystRating.BUY: 2.0,
        AnalystRating.HOLD: 3.0,
        AnalystRating.SELL: 4.0,
        AnalystRating.STRONG_SELL: 5.0
    }
    
    # Reverse mapping for consensus calculation
    SCORE_TO_RATING = {
        (1.0, 1.5): AnalystRating.STRONG_BUY,
        (1.5, 2.5): AnalystRating.BUY,
        (2.5, 3.5): AnalystRating.HOLD,
        (3.5, 4.5): AnalystRating.SELL,
        (4.5, 5.0): AnalystRating.STRONG_SELL
    }
    
    async def get_analyst_ratings(
        self,
        symbol: str,
        days_back: int = 90,
        limit: int = 50
    ) -> List[AnalystRatingResponse]:
        """Get recent analyst ratings for a symbol."""
        async with get_async_session() as session:
            try:
                cutoff_date = date.today() - timedelta(days=days_back)
                
                query = select(AnalystRatingRecord).where(
                    and_(
                        AnalystRatingRecord.symbol == symbol.upper(),
                        AnalystRatingRecord.rating_date >= cutoff_date
                    )
                ).order_by(desc(AnalystRatingRecord.rating_date)).limit(limit)
                
                result = await session.execute(query)
                ratings = result.scalars().all()
                
                # Convert to response models
                response_ratings = []
                for rating in ratings:
                    # Get analyst and firm info
                    analyst_info = await self._get_analyst_info(session, rating.analyst_id)
                    firm_info = await self._get_firm_info(session, rating.firm_id)
                    
                    response_ratings.append(AnalystRatingResponse(
                        id=rating.id,
                        symbol=rating.symbol,
                        analyst_name=analyst_info.get('name') if analyst_info else None,
                        firm_name=firm_info.get('name') if firm_info else None,
                        rating=rating.rating,
                        price_target=rating.price_target,
                        current_price=rating.current_price,
                        upside_potential=rating.upside_potential,
                        rating_date=rating.rating_date,
                        headline=rating.headline,
                        summary=rating.summary
                    ))
                
                return response_ratings
                
            except Exception as e:
                logger.error(f"Error getting analyst ratings for {symbol}: {e}")
                return []
    
    async def calculate_consensus_rating(self, symbol: str) -> Optional[ConsensusRatingResponse]:
        """Calculate and return consensus rating for a symbol."""
        async with get_async_session() as session:
            try:
                # Get recent ratings (last 6 months)
                cutoff_date = date.today() - timedelta(days=180)
                
                # Get latest rating from each analyst (to avoid double counting)
                subquery = select(
                    AnalystRatingRecord.analyst_id,
                    func.max(AnalystRatingRecord.rating_date).label('latest_date')
                ).where(
                    and_(
                        AnalystRatingRecord.symbol == symbol.upper(),
                        AnalystRatingRecord.rating_date >= cutoff_date
                    )
                ).group_by(AnalystRatingRecord.analyst_id).subquery()
                
                query = select(AnalystRatingRecord).join(
                    subquery,
                    and_(
                        AnalystRatingRecord.analyst_id == subquery.c.analyst_id,
                        AnalystRatingRecord.rating_date == subquery.c.latest_date
                    )
                ).where(AnalystRatingRecord.symbol == symbol.upper())
                
                result = await session.execute(query)
                latest_ratings = result.scalars().all()
                
                if not latest_ratings:
                    return None
                
                # Calculate consensus metrics
                rating_counts = {
                    AnalystRating.STRONG_BUY: 0,
                    AnalystRating.BUY: 0,
                    AnalystRating.HOLD: 0,
                    AnalystRating.SELL: 0,
                    AnalystRating.STRONG_SELL: 0
                }
                
                price_targets = []
                total_ratings = len(latest_ratings)
                
                for rating in latest_ratings:
                    rating_counts[rating.rating] += 1
                    if rating.price_target:
                        price_targets.append(rating.price_target)
                
                # Calculate consensus score
                weighted_score = sum(
                    self.RATING_SCORES[rating.rating] for rating in latest_ratings
                ) / total_ratings
                
                # Determine consensus rating
                consensus_rating = self._score_to_rating(weighted_score)
                
                # Calculate price target statistics
                avg_price_target = None
                median_price_target = None
                high_price_target = None
                low_price_target = None
                
                if price_targets:
                    avg_price_target = Decimal(str(mean(price_targets)))
                    median_price_target = Decimal(str(median(price_targets)))
                    high_price_target = max(price_targets)
                    low_price_target = min(price_targets)
                
                # Calculate trend
                rating_trend = await self._calculate_rating_trend(session, symbol)
                
                # Get or create consensus record
                consensus = await self._update_consensus_record(
                    session, symbol, consensus_rating, weighted_score,
                    rating_counts, avg_price_target, median_price_target,
                    high_price_target, low_price_target, len(price_targets),
                    rating_trend, total_ratings
                )
                
                return ConsensusRatingResponse(
                    symbol=symbol.upper(),
                    consensus_rating=consensus_rating,
                    consensus_score=Decimal(str(weighted_score)),
                    strong_buy_count=rating_counts[AnalystRating.STRONG_BUY],
                    buy_count=rating_counts[AnalystRating.BUY],
                    hold_count=rating_counts[AnalystRating.HOLD],
                    sell_count=rating_counts[AnalystRating.SELL],
                    strong_sell_count=rating_counts[AnalystRating.STRONG_SELL],
                    total_ratings=total_ratings,
                    average_price_target=avg_price_target,
                    median_price_target=median_price_target,
                    high_price_target=high_price_target,
                    low_price_target=low_price_target,
                    average_accuracy=None,  # TODO: Calculate from historical performance
                    rating_trend=rating_trend,
                    last_updated=datetime.now(timezone.utc)
                )
                
            except Exception as e:
                logger.error(f"Error calculating consensus for {symbol}: {e}")
                return None
    
    async def analyze_rating_trends(
        self,
        symbol: str,
        days_back: int = 90
    ) -> Optional[RatingTrendAnalysis]:
        """Analyze rating trends and changes for a symbol."""
        async with get_async_session() as session:
            try:
                cutoff_date = date.today() - timedelta(days=days_back)
                
                # Get all rating changes in the period
                query = select(AnalystRatingRecord).where(
                    and_(
                        AnalystRatingRecord.symbol == symbol.upper(),
                        AnalystRatingRecord.rating_date >= cutoff_date,
                        AnalystRatingRecord.rating_change.is_not(None)
                    )
                ).order_by(desc(AnalystRatingRecord.rating_date))
                
                result = await session.execute(query)
                rating_changes = result.scalars().all()
                
                if not rating_changes:
                    return None
                
                # Count upgrades and downgrades
                upgrades = [r for r in rating_changes if r.rating_change == RatingChange.UPGRADE]
                downgrades = [r for r in rating_changes if r.rating_change == RatingChange.DOWNGRADE]
                
                upgrades_count = len(upgrades)
                downgrades_count = len(downgrades)
                net_change = upgrades_count - downgrades_count
                
                # Determine trend direction
                if net_change > 2:
                    trend_direction = "bullish"
                    trend_strength = min(1.0, abs(net_change) / 10.0)
                elif net_change < -2:
                    trend_direction = "bearish"
                    trend_strength = min(1.0, abs(net_change) / 10.0)
                else:
                    trend_direction = "neutral"
                    trend_strength = 0.5
                
                # Get recent upgrades and downgrades for response
                recent_upgrades = await self._convert_to_response_format(session, upgrades[:5])
                recent_downgrades = await self._convert_to_response_format(session, downgrades[:5])
                
                return RatingTrendAnalysis(
                    symbol=symbol.upper(),
                    trend_direction=trend_direction,
                    trend_strength=Decimal(str(trend_strength)),
                    upgrades_count=upgrades_count,
                    downgrades_count=downgrades_count,
                    net_change=net_change,
                    recent_upgrades=recent_upgrades,
                    recent_downgrades=recent_downgrades,
                    rating_price_correlation=None  # TODO: Calculate correlation
                )
                
            except Exception as e:
                logger.error(f"Error analyzing trends for {symbol}: {e}")
                return None
    
    async def analyze_price_targets(
        self,
        symbol: str,
        current_price: Decimal
    ) -> Optional[PriceTargetAnalysis]:
        """Analyze price targets for a symbol."""
        async with get_async_session() as session:
            try:
                # Get recent price targets (last 6 months)
                cutoff_date = date.today() - timedelta(days=180)
                
                query = select(AnalystRatingRecord).where(
                    and_(
                        AnalystRatingRecord.symbol == symbol.upper(),
                        AnalystRatingRecord.rating_date >= cutoff_date,
                        AnalystRatingRecord.price_target.is_not(None)
                    )
                )
                
                result = await session.execute(query)
                ratings_with_targets = result.scalars().all()
                
                if not ratings_with_targets:
                    return None
                
                price_targets = [r.price_target for r in ratings_with_targets]
                
                # Calculate statistics
                average_target = Decimal(str(mean(price_targets)))
                median_target = Decimal(str(median(price_targets)))
                high_target = max(price_targets)
                low_target = min(price_targets)
                
                # Calculate upside
                upside_to_average = ((average_target - current_price) / current_price) * 100
                upside_to_median = ((median_target - current_price) / current_price) * 100
                
                # Count targets above/below current price
                targets_above = sum(1 for target in price_targets if target > current_price)
                targets_below = sum(1 for target in price_targets if target <= current_price)
                
                target_spread = high_target - low_target
                
                return PriceTargetAnalysis(
                    symbol=symbol.upper(),
                    current_price=current_price,
                    average_price_target=average_target,
                    median_price_target=median_target,
                    upside_to_average=upside_to_average,
                    upside_to_median=upside_to_median,
                    targets_above_current=targets_above,
                    targets_below_current=targets_below,
                    target_spread=target_spread,
                    historical_accuracy=None,  # TODO: Calculate from historical data
                    average_miss_percentage=None
                )
                
            except Exception as e:
                logger.error(f"Error analyzing price targets for {symbol}: {e}")
                return None
    
    async def get_top_performing_analysts(
        self,
        limit: int = 20,
        sector: Optional[str] = None
    ) -> List[AnalystPerformanceMetrics]:
        """Get top performing analysts by accuracy."""
        async with get_async_session() as session:
            try:
                query = select(Analyst).where(
                    and_(
                        Analyst.active == True,
                        Analyst.accuracy_score.is_not(None)
                    )
                ).order_by(desc(Analyst.accuracy_score)).limit(limit)
                
                result = await session.execute(query)
                analysts = result.scalars().all()
                
                performance_metrics = []
                for analyst in analysts:
                    # Get firm info
                    firm_info = await self._get_firm_info(session, analyst.firm_id)
                    
                    # Calculate additional metrics
                    metrics = await self._calculate_analyst_metrics(session, analyst.id)
                    
                    performance_metrics.append(AnalystPerformanceMetrics(
                        analyst_id=analyst.id,
                        analyst_name=analyst.name,
                        firm_name=firm_info.get('name', 'Unknown') if firm_info else 'Unknown',
                        overall_accuracy=analyst.accuracy_score or Decimal('0.0'),
                        price_target_accuracy=metrics.get('price_target_accuracy', Decimal('0.0')),
                        timing_score=metrics.get('timing_score', Decimal('0.0')),
                        total_ratings=metrics.get('total_ratings', 0),
                        ratings_this_year=metrics.get('ratings_this_year', 0),
                        stocks_covered=analyst.stocks_covered or 0,
                        successful_upgrades=metrics.get('successful_upgrades', Decimal('0.0')),
                        successful_downgrades=metrics.get('successful_downgrades', Decimal('0.0')),
                        firm_rank=None,
                        sector_rank=None,
                        overall_rank=None
                    ))
                
                return performance_metrics
                
            except Exception as e:
                logger.error(f"Error getting top analysts: {e}")
                return []
    
    async def add_analyst_rating(
        self,
        symbol: str,
        analyst_id: UUID,
        rating: AnalystRating,
        price_target: Optional[Decimal] = None,
        headline: Optional[str] = None,
        summary: Optional[str] = None,
        current_price: Optional[Decimal] = None,
        rating_date: Optional[date] = None
    ) -> Optional[UUID]:
        """Add a new analyst rating."""
        async with get_async_session() as session:
            try:
                # Get analyst info to get firm_id
                analyst_result = await session.execute(
                    select(Analyst).where(Analyst.id == analyst_id)
                )
                analyst = analyst_result.scalar_one_or_none()
                
                if not analyst:
                    logger.error(f"Analyst {analyst_id} not found")
                    return None
                
                # Calculate upside potential if we have both price target and current price
                upside_potential = None
                if price_target and current_price and current_price > 0:
                    upside_potential = ((price_target - current_price) / current_price) * 100
                
                # Create new rating record
                new_rating = AnalystRatingRecord(
                    symbol=symbol.upper(),
                    analyst_id=analyst_id,
                    firm_id=analyst.firm_id,
                    rating=rating,
                    price_target=price_target,
                    current_price=current_price,
                    upside_potential=upside_potential,
                    rating_date=rating_date or date.today(),
                    headline=headline,
                    summary=summary
                )
                
                session.add(new_rating)
                await session.commit()
                
                # Update consensus rating for the symbol
                await self.calculate_consensus_rating(symbol)
                
                return new_rating.id
                
            except Exception as e:
                logger.error(f"Error adding analyst rating: {e}")
                await session.rollback()
                return None
    
    # Helper methods
    async def _get_analyst_info(self, session: AsyncSession, analyst_id: UUID) -> Optional[Dict]:
        """Get analyst information."""
        result = await session.execute(
            select(Analyst).where(Analyst.id == analyst_id)
        )
        analyst = result.scalar_one_or_none()
        return {'name': analyst.name} if analyst else None
    
    async def _get_firm_info(self, session: AsyncSession, firm_id: UUID) -> Optional[Dict]:
        """Get firm information."""
        result = await session.execute(
            select(AnalystFirm).where(AnalystFirm.id == firm_id)
        )
        firm = result.scalar_one_or_none()
        return {'name': firm.name} if firm else None
    
    def _score_to_rating(self, score: float) -> AnalystRating:
        """Convert numeric score to rating."""
        for (min_score, max_score), rating in self.SCORE_TO_RATING.items():
            if min_score <= score < max_score:
                return rating
        return AnalystRating.STRONG_SELL  # Default for scores >= 4.5
    
    async def _calculate_rating_trend(self, session: AsyncSession, symbol: str) -> str:
        """Calculate recent rating trend."""
        cutoff_date = date.today() - timedelta(days=30)
        
        query = select(AnalystRatingRecord).where(
            and_(
                AnalystRatingRecord.symbol == symbol.upper(),
                AnalystRatingRecord.rating_date >= cutoff_date,
                AnalystRatingRecord.rating_change.is_not(None)
            )
        )
        
        result = await session.execute(query)
        recent_changes = result.scalars().all()
        
        if not recent_changes:
            return "stable"
        
        upgrades = sum(1 for r in recent_changes if r.rating_change == RatingChange.UPGRADE)
        downgrades = sum(1 for r in recent_changes if r.rating_change == RatingChange.DOWNGRADE)
        
        if upgrades > downgrades:
            return "improving"
        elif downgrades > upgrades:
            return "deteriorating"
        else:
            return "stable"
    
    async def _update_consensus_record(
        self, session: AsyncSession, symbol: str, consensus_rating: AnalystRating,
        consensus_score: float, rating_counts: Dict, avg_price_target: Optional[Decimal],
        median_price_target: Optional[Decimal], high_price_target: Optional[Decimal],
        low_price_target: Optional[Decimal], price_target_count: int,
        rating_trend: str, total_ratings: int
    ) -> ConsensusRating:
        """Update or create consensus rating record."""
        
        # Check if consensus record exists
        result = await session.execute(
            select(ConsensusRating).where(ConsensusRating.symbol == symbol.upper())
        )
        consensus = result.scalar_one_or_none()
        
        if consensus:
            # Update existing record
            consensus.consensus_rating = consensus_rating
            consensus.consensus_score = Decimal(str(consensus_score))
            consensus.strong_buy_count = rating_counts[AnalystRating.STRONG_BUY]
            consensus.buy_count = rating_counts[AnalystRating.BUY]
            consensus.hold_count = rating_counts[AnalystRating.HOLD]
            consensus.sell_count = rating_counts[AnalystRating.SELL]
            consensus.strong_sell_count = rating_counts[AnalystRating.STRONG_SELL]
            consensus.total_ratings = total_ratings
            consensus.average_price_target = avg_price_target
            consensus.median_price_target = median_price_target
            consensus.high_price_target = high_price_target
            consensus.low_price_target = low_price_target
            consensus.price_target_count = price_target_count
            consensus.rating_trend = rating_trend
            consensus.last_updated = datetime.now(timezone.utc)
        else:
            # Create new record
            consensus = ConsensusRating(
                symbol=symbol.upper(),
                consensus_rating=consensus_rating,
                consensus_score=Decimal(str(consensus_score)),
                strong_buy_count=rating_counts[AnalystRating.STRONG_BUY],
                buy_count=rating_counts[AnalystRating.BUY],
                hold_count=rating_counts[AnalystRating.HOLD],
                sell_count=rating_counts[AnalystRating.SELL],
                strong_sell_count=rating_counts[AnalystRating.STRONG_SELL],
                total_ratings=total_ratings,
                average_price_target=avg_price_target,
                median_price_target=median_price_target,
                high_price_target=high_price_target,
                low_price_target=low_price_target,
                price_target_count=price_target_count,
                rating_trend=rating_trend,
                last_updated=datetime.now(timezone.utc)
            )
            session.add(consensus)
        
        await session.commit()
        return consensus
    
    async def _convert_to_response_format(
        self, session: AsyncSession, ratings: List[AnalystRatingRecord]
    ) -> List[AnalystRatingResponse]:
        """Convert database records to response format."""
        response_ratings = []
        for rating in ratings:
            analyst_info = await self._get_analyst_info(session, rating.analyst_id)
            firm_info = await self._get_firm_info(session, rating.firm_id)
            
            response_ratings.append(AnalystRatingResponse(
                id=rating.id,
                symbol=rating.symbol,
                analyst_name=analyst_info.get('name') if analyst_info else None,
                firm_name=firm_info.get('name') if firm_info else None,
                rating=rating.rating,
                price_target=rating.price_target,
                current_price=rating.current_price,
                upside_potential=rating.upside_potential,
                rating_date=rating.rating_date,
                headline=rating.headline,
                summary=rating.summary
            ))
        
        return response_ratings
    
    async def _calculate_analyst_metrics(self, session: AsyncSession, analyst_id: UUID) -> Dict:
        """Calculate performance metrics for an analyst."""
        # Get all ratings for this analyst
        result = await session.execute(
            select(AnalystRatingRecord).where(AnalystRatingRecord.analyst_id == analyst_id)
        )
        all_ratings = result.scalars().all()
        
        # Calculate metrics
        total_ratings = len(all_ratings)
        current_year = date.today().year
        ratings_this_year = sum(1 for r in all_ratings if r.rating_date.year == current_year)
        
        # Calculate success rates (simplified)
        successful_upgrades = Decimal('0.75')  # Mock data
        successful_downgrades = Decimal('0.65')  # Mock data
        price_target_accuracy = Decimal('0.70')  # Mock data
        timing_score = Decimal('0.68')  # Mock data
        
        return {
            'total_ratings': total_ratings,
            'ratings_this_year': ratings_this_year,
            'successful_upgrades': successful_upgrades,
            'successful_downgrades': successful_downgrades,
            'price_target_accuracy': price_target_accuracy,
            'timing_score': timing_score
        }