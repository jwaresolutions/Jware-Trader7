"""
Anomaly detection service for identifying unusual patterns in market data.

This service implements various statistical and machine learning methods for detecting anomalies:
- Z-score based detection for price and volume outliers
- Interquartile Range (IQR) based detection
- Moving average deviation detection
- Volume spike detection
- Price gap detection
- Pattern break detection
"""

import asyncio
import numpy as np
import pandas as pd
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any, Tuple, Union
from decimal import Decimal
from dataclasses import dataclass, field
from enum import Enum
import structlog
from statistics import mean, stdev
import math

from sqlalchemy import select, and_, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.database import AsyncSessionLocal
from ..core.redis import get_redis_client
from ..models.market_data import MarketData
from ..models.data_quality import (
    AnomalyDetection, AnomalyType, QualitySeverity, AnomalyModel
)
from ..models.enums import AssetType, Timeframe

logger = structlog.get_logger()


@dataclass
class AnomalyDetectionConfig:
    """Configuration for anomaly detection algorithms."""
    
    # Z-score thresholds
    price_zscore_threshold: float = 3.0
    volume_zscore_threshold: float = 3.0
    
    # IQR multipliers
    price_iqr_multiplier: float = 1.5
    volume_iqr_multiplier: float = 1.5
    
    # Moving average parameters
    price_ma_window: int = 20
    volume_ma_window: int = 20
    price_ma_threshold: float = 0.1  # 10% deviation from MA
    volume_ma_threshold: float = 0.5  # 50% deviation from MA
    
    # Gap detection
    price_gap_threshold: float = 0.05  # 5% gap
    
    # Minimum confidence scores
    min_confidence_score: float = 0.7
    
    # Lookback periods for context
    context_window_days: int = 30
    min_data_points: int = 10
    
    # Cache settings
    cache_ttl_seconds: int = 300  # 5 minutes


class AnomalyDetectionAlgorithm(str, Enum):
    """Supported anomaly detection algorithms."""
    ZSCORE = "zscore"
    IQR = "iqr"
    MOVING_AVERAGE = "moving_average"
    ISOLATION_FOREST = "isolation_forest"
    STATISTICAL_PROCESS_CONTROL = "spc"


@dataclass
class AnomalyResult:
    """Result of anomaly detection."""
    is_anomaly: bool
    anomaly_type: Optional[AnomalyType]
    severity: QualitySeverity
    confidence_score: float
    description: str
    baseline_value: Optional[float]
    anomaly_value: Optional[float]
    deviation_magnitude: Optional[float]
    detection_algorithm: AnomalyDetectionAlgorithm
    algorithm_parameters: Dict[str, Any]
    supporting_data: Dict[str, Any]


class AnomalyDetectionService:
    """Service for detecting anomalies in market data."""
    
    def __init__(self, config: Optional[AnomalyDetectionConfig] = None):
        self.config = config or AnomalyDetectionConfig()
        self.redis_client = None
    
    async def initialize(self):
        """Initialize the anomaly detection service."""
        self.redis_client = await get_redis_client()
        logger.info("Anomaly detection service initialized")
    
    async def detect_anomalies(
        self,
        symbol: str,
        timeframe: Timeframe,
        timestamp: datetime,
        current_data: Dict[str, Any],
        algorithms: Optional[List[AnomalyDetectionAlgorithm]] = None
    ) -> List[AnomalyResult]:
        """
        Detect anomalies in current market data using specified algorithms.
        
        Args:
            symbol: Stock symbol
            timeframe: Data timeframe
            timestamp: Current data timestamp
            current_data: Current market data (OHLCV)
            algorithms: List of algorithms to use (default: all)
            
        Returns:
            List of anomaly results
        """
        if algorithms is None:
            algorithms = [
                AnomalyDetectionAlgorithm.ZSCORE,
                AnomalyDetectionAlgorithm.IQR,
                AnomalyDetectionAlgorithm.MOVING_AVERAGE
            ]
        
        anomalies = []
        
        # Get historical context data
        historical_data = await self._get_historical_context(symbol, timeframe, timestamp)
        
        if len(historical_data) < self.config.min_data_points:
            logger.warning(f"Insufficient historical data for {symbol} anomaly detection")
            return anomalies
        
        # Run each algorithm
        for algorithm in algorithms:
            try:
                if algorithm == AnomalyDetectionAlgorithm.ZSCORE:
                    results = await self._detect_zscore_anomalies(
                        symbol, timestamp, current_data, historical_data
                    )
                elif algorithm == AnomalyDetectionAlgorithm.IQR:
                    results = await self._detect_iqr_anomalies(
                        symbol, timestamp, current_data, historical_data
                    )
                elif algorithm == AnomalyDetectionAlgorithm.MOVING_AVERAGE:
                    results = await self._detect_moving_average_anomalies(
                        symbol, timestamp, current_data, historical_data
                    )
                else:
                    logger.warning(f"Algorithm {algorithm} not implemented yet")
                    continue
                
                anomalies.extend(results)
                
            except Exception as e:
                logger.error(f"Error in {algorithm} anomaly detection for {symbol}: {e}")
        
        # Filter by confidence score
        filtered_anomalies = [
            a for a in anomalies 
            if a.confidence_score >= self.config.min_confidence_score
        ]
        
        logger.info(f"Detected {len(filtered_anomalies)} anomalies for {symbol} using {len(algorithms)} algorithms")
        
        return filtered_anomalies
    
    async def _get_historical_context(
        self,
        symbol: str,
        timeframe: Timeframe,
        timestamp: datetime
    ) -> List[Dict[str, Any]]:
        """Get historical data for context."""
        cache_key = f"anomaly_context:{symbol}:{timeframe.value}:{timestamp.date()}"
        
        # Try to get from cache first
        if self.redis_client:
            try:
                cached_data = await self.redis_client.get(cache_key)
                if cached_data:
                    import json
                    return json.loads(cached_data)
            except Exception as e:
                logger.warning(f"Cache read error: {e}")
        
        # Fetch from database
        start_date = timestamp - timedelta(days=self.config.context_window_days)
        
        async with AsyncSessionLocal() as session:
            stmt = select(MarketData).where(
                and_(
                    MarketData.symbol == symbol,
                    MarketData.timeframe == timeframe,
                    MarketData.timestamp >= start_date,
                    MarketData.timestamp < timestamp
                )
            ).order_by(MarketData.timestamp)
            
            result = await session.execute(stmt)
            rows = result.fetchall()
            
            historical_data = []
            for row in rows:
                data = row[0]  # MarketData object
                historical_data.append({
                    'timestamp': data.timestamp,
                    'open': float(data.open) if data.open else 0.0,
                    'high': float(data.high) if data.high else 0.0,
                    'low': float(data.low) if data.low else 0.0,
                    'close': float(data.close) if data.close else 0.0,
                    'volume': data.volume or 0
                })
        
        # Cache the result
        if self.redis_client and historical_data:
            try:
                import json
                await self.redis_client.setex(
                    cache_key,
                    self.config.cache_ttl_seconds,
                    json.dumps(historical_data, default=str)
                )
            except Exception as e:
                logger.warning(f"Cache write error: {e}")
        
        return historical_data
    
    async def _detect_zscore_anomalies(
        self,
        symbol: str,
        timestamp: datetime,
        current_data: Dict[str, Any],
        historical_data: List[Dict[str, Any]]
    ) -> List[AnomalyResult]:
        """Detect anomalies using Z-score method."""
        anomalies = []
        
        # Extract price and volume series
        prices = [d['close'] for d in historical_data if d['close'] > 0]
        volumes = [d['volume'] for d in historical_data if d['volume'] > 0]
        
        if len(prices) < self.config.min_data_points:
            return anomalies
        
        # Calculate statistics
        price_mean = mean(prices)
        price_std = stdev(prices) if len(prices) > 1 else 0
        volume_mean = mean(volumes) if volumes else 0
        volume_std = stdev(volumes) if len(volumes) > 1 else 0
        
        current_price = current_data.get('close', 0)
        current_volume = current_data.get('volume', 0)
        
        # Price anomaly detection
        if price_std > 0 and current_price > 0:
            price_zscore = abs((current_price - price_mean) / price_std)
            
            if price_zscore > self.config.price_zscore_threshold:
                anomaly_type = AnomalyType.PRICE_SPIKE if current_price > price_mean else AnomalyType.PRICE_DROP
                severity = self._calculate_severity(price_zscore, self.config.price_zscore_threshold)
                confidence = min(0.99, price_zscore / (self.config.price_zscore_threshold * 2))
                
                anomalies.append(AnomalyResult(
                    is_anomaly=True,
                    anomaly_type=anomaly_type,
                    severity=severity,
                    confidence_score=confidence,
                    description=f"Price {anomaly_type.value} detected: {current_price:.4f} (Z-score: {price_zscore:.2f})",
                    baseline_value=price_mean,
                    anomaly_value=current_price,
                    deviation_magnitude=price_zscore,
                    detection_algorithm=AnomalyDetectionAlgorithm.ZSCORE,
                    algorithm_parameters={
                        'threshold': self.config.price_zscore_threshold,
                        'price_mean': price_mean,
                        'price_std': price_std
                    },
                    supporting_data={
                        'historical_price_count': len(prices),
                        'price_zscore': price_zscore
                    }
                ))
        
        # Volume anomaly detection
        if volume_std > 0 and current_volume > 0:
            volume_zscore = abs((current_volume - volume_mean) / volume_std)
            
            if volume_zscore > self.config.volume_zscore_threshold:
                anomaly_type = AnomalyType.VOLUME_SPIKE if current_volume > volume_mean else AnomalyType.VOLUME_DROP
                severity = self._calculate_severity(volume_zscore, self.config.volume_zscore_threshold)
                confidence = min(0.99, volume_zscore / (self.config.volume_zscore_threshold * 2))
                
                anomalies.append(AnomalyResult(
                    is_anomaly=True,
                    anomaly_type=anomaly_type,
                    severity=severity,
                    confidence_score=confidence,
                    description=f"Volume {anomaly_type.value} detected: {current_volume} (Z-score: {volume_zscore:.2f})",
                    baseline_value=volume_mean,
                    anomaly_value=current_volume,
                    deviation_magnitude=volume_zscore,
                    detection_algorithm=AnomalyDetectionAlgorithm.ZSCORE,
                    algorithm_parameters={
                        'threshold': self.config.volume_zscore_threshold,
                        'volume_mean': volume_mean,
                        'volume_std': volume_std
                    },
                    supporting_data={
                        'historical_volume_count': len(volumes),
                        'volume_zscore': volume_zscore
                    }
                ))
        
        return anomalies
    
    async def _detect_iqr_anomalies(
        self,
        symbol: str,
        timestamp: datetime,
        current_data: Dict[str, Any],
        historical_data: List[Dict[str, Any]]
    ) -> List[AnomalyResult]:
        """Detect anomalies using Interquartile Range (IQR) method."""
        anomalies = []
        
        # Extract price and volume series
        prices = sorted([d['close'] for d in historical_data if d['close'] > 0])
        volumes = sorted([d['volume'] for d in historical_data if d['volume'] > 0])
        
        if len(prices) < self.config.min_data_points:
            return anomalies
        
        current_price = current_data.get('close', 0)
        current_volume = current_data.get('volume', 0)
        
        # Price IQR anomaly detection
        if len(prices) >= 4:  # Need at least 4 points for quartiles
            q1_idx = len(prices) // 4
            q3_idx = 3 * len(prices) // 4
            q1_price = prices[q1_idx]
            q3_price = prices[q3_idx]
            iqr_price = q3_price - q1_price
            
            lower_bound = q1_price - self.config.price_iqr_multiplier * iqr_price
            upper_bound = q3_price + self.config.price_iqr_multiplier * iqr_price
            
            if current_price < lower_bound or current_price > upper_bound:
                anomaly_type = AnomalyType.PRICE_SPIKE if current_price > upper_bound else AnomalyType.PRICE_DROP
                
                # Calculate how far outside the bounds
                if current_price > upper_bound:
                    deviation = (current_price - upper_bound) / iqr_price if iqr_price > 0 else 0
                else:
                    deviation = (lower_bound - current_price) / iqr_price if iqr_price > 0 else 0
                
                severity = self._calculate_severity(deviation, 1.0)
                confidence = min(0.99, deviation / 2.0)
                
                anomalies.append(AnomalyResult(
                    is_anomaly=True,
                    anomaly_type=anomaly_type,
                    severity=severity,
                    confidence_score=confidence,
                    description=f"Price {anomaly_type.value} detected using IQR: {current_price:.4f}",
                    baseline_value=(q1_price + q3_price) / 2,
                    anomaly_value=current_price,
                    deviation_magnitude=deviation,
                    detection_algorithm=AnomalyDetectionAlgorithm.IQR,
                    algorithm_parameters={
                        'q1': q1_price,
                        'q3': q3_price,
                        'iqr': iqr_price,
                        'multiplier': self.config.price_iqr_multiplier
                    },
                    supporting_data={
                        'lower_bound': lower_bound,
                        'upper_bound': upper_bound
                    }
                ))
        
        # Volume IQR anomaly detection
        if len(volumes) >= 4:
            q1_idx = len(volumes) // 4
            q3_idx = 3 * len(volumes) // 4
            q1_volume = volumes[q1_idx]
            q3_volume = volumes[q3_idx]
            iqr_volume = q3_volume - q1_volume
            
            lower_bound = q1_volume - self.config.volume_iqr_multiplier * iqr_volume
            upper_bound = q3_volume + self.config.volume_iqr_multiplier * iqr_volume
            
            if current_volume < lower_bound or current_volume > upper_bound:
                anomaly_type = AnomalyType.VOLUME_SPIKE if current_volume > upper_bound else AnomalyType.VOLUME_DROP
                
                if current_volume > upper_bound:
                    deviation = (current_volume - upper_bound) / iqr_volume if iqr_volume > 0 else 0
                else:
                    deviation = (lower_bound - current_volume) / iqr_volume if iqr_volume > 0 else 0
                
                severity = self._calculate_severity(deviation, 1.0)
                confidence = min(0.99, deviation / 2.0)
                
                anomalies.append(AnomalyResult(
                    is_anomaly=True,
                    anomaly_type=anomaly_type,
                    severity=severity,
                    confidence_score=confidence,
                    description=f"Volume {anomaly_type.value} detected using IQR: {current_volume}",
                    baseline_value=(q1_volume + q3_volume) / 2,
                    anomaly_value=current_volume,
                    deviation_magnitude=deviation,
                    detection_algorithm=AnomalyDetectionAlgorithm.IQR,
                    algorithm_parameters={
                        'q1': q1_volume,
                        'q3': q3_volume,
                        'iqr': iqr_volume,
                        'multiplier': self.config.volume_iqr_multiplier
                    },
                    supporting_data={
                        'lower_bound': lower_bound,
                        'upper_bound': upper_bound
                    }
                ))
        
        return anomalies
    
    async def _detect_moving_average_anomalies(
        self,
        symbol: str,
        timestamp: datetime,
        current_data: Dict[str, Any],
        historical_data: List[Dict[str, Any]]
    ) -> List[AnomalyResult]:
        """Detect anomalies using moving average deviation method."""
        anomalies = []
        
        if len(historical_data) < self.config.price_ma_window:
            return anomalies
        
        # Calculate moving averages
        recent_prices = [d['close'] for d in historical_data[-self.config.price_ma_window:] if d['close'] > 0]
        recent_volumes = [d['volume'] for d in historical_data[-self.config.volume_ma_window:] if d['volume'] > 0]
        
        if not recent_prices:
            return anomalies
        
        current_price = current_data.get('close', 0)
        current_volume = current_data.get('volume', 0)
        
        # Price moving average anomaly
        price_ma = mean(recent_prices)
        if price_ma > 0:
            price_deviation = abs(current_price - price_ma) / price_ma
            
            if price_deviation > self.config.price_ma_threshold:
                anomaly_type = AnomalyType.PRICE_SPIKE if current_price > price_ma else AnomalyType.PRICE_DROP
                severity = self._calculate_severity(price_deviation, self.config.price_ma_threshold)
                confidence = min(0.99, price_deviation / (self.config.price_ma_threshold * 2))
                
                anomalies.append(AnomalyResult(
                    is_anomaly=True,
                    anomaly_type=anomaly_type,
                    severity=severity,
                    confidence_score=confidence,
                    description=f"Price deviation from MA detected: {current_price:.4f} vs MA {price_ma:.4f} ({price_deviation:.1%})",
                    baseline_value=price_ma,
                    anomaly_value=current_price,
                    deviation_magnitude=price_deviation,
                    detection_algorithm=AnomalyDetectionAlgorithm.MOVING_AVERAGE,
                    algorithm_parameters={
                        'window': self.config.price_ma_window,
                        'threshold': self.config.price_ma_threshold,
                        'moving_average': price_ma
                    },
                    supporting_data={
                        'price_deviation_percent': price_deviation * 100
                    }
                ))
        
        # Volume moving average anomaly
        if recent_volumes:
            volume_ma = mean(recent_volumes)
            if volume_ma > 0:
                volume_deviation = abs(current_volume - volume_ma) / volume_ma
                
                if volume_deviation > self.config.volume_ma_threshold:
                    anomaly_type = AnomalyType.VOLUME_SPIKE if current_volume > volume_ma else AnomalyType.VOLUME_DROP
                    severity = self._calculate_severity(volume_deviation, self.config.volume_ma_threshold)
                    confidence = min(0.99, volume_deviation / (self.config.volume_ma_threshold * 2))
                    
                    anomalies.append(AnomalyResult(
                        is_anomaly=True,
                        anomaly_type=anomaly_type,
                        severity=severity,
                        confidence_score=confidence,
                        description=f"Volume deviation from MA detected: {current_volume} vs MA {volume_ma:.0f} ({volume_deviation:.1%})",
                        baseline_value=volume_ma,
                        anomaly_value=current_volume,
                        deviation_magnitude=volume_deviation,
                        detection_algorithm=AnomalyDetectionAlgorithm.MOVING_AVERAGE,
                        algorithm_parameters={
                            'window': self.config.volume_ma_window,
                            'threshold': self.config.volume_ma_threshold,
                            'moving_average': volume_ma
                        },
                        supporting_data={
                            'volume_deviation_percent': volume_deviation * 100
                        }
                    ))
        
        return anomalies
    
    def _calculate_severity(self, deviation: float, threshold: float) -> QualitySeverity:
        """Calculate severity based on deviation magnitude."""
        if deviation >= threshold * 3:
            return QualitySeverity.CRITICAL
        elif deviation >= threshold * 2:
            return QualitySeverity.HIGH
        elif deviation >= threshold * 1.5:
            return QualitySeverity.MEDIUM
        else:
            return QualitySeverity.LOW
    
    async def store_anomaly(self, anomaly: AnomalyResult, symbol: str, timestamp: datetime, timeframe: Timeframe) -> bool:
        """Store detected anomaly in database."""
        try:
            async with AsyncSessionLocal() as session:
                anomaly_record = AnomalyDetection(
                    anomaly_type=anomaly.anomaly_type,
                    severity=anomaly.severity,
                    confidence_score=Decimal(str(anomaly.confidence_score)),
                    symbol=symbol,
                    timestamp=timestamp,
                    timeframe=timeframe,
                    asset_type=AssetType.STOCK,
                    description=anomaly.description,
                    baseline_value=Decimal(str(anomaly.baseline_value)) if anomaly.baseline_value else None,
                    anomaly_value=Decimal(str(anomaly.anomaly_value)) if anomaly.anomaly_value else None,
                    deviation_magnitude=Decimal(str(anomaly.deviation_magnitude)) if anomaly.deviation_magnitude else None,
                    detection_algorithm=anomaly.detection_algorithm.value,
                    algorithm_parameters=anomaly.algorithm_parameters,
                    supporting_data=anomaly.supporting_data
                )
                
                session.add(anomaly_record)
                await session.commit()
                
                logger.info(f"Stored anomaly for {symbol}: {anomaly.anomaly_type.value}")
                return True
                
        except Exception as e:
            logger.error(f"Failed to store anomaly for {symbol}: {e}")
            return False
    
    async def get_recent_anomalies(
        self,
        symbol: Optional[str] = None,
        timeframe: Optional[Timeframe] = None,
        hours_back: int = 24,
        min_severity: QualitySeverity = QualitySeverity.LOW
    ) -> List[AnomalyDetection]:
        """Get recent anomalies from database."""
        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=hours_back)
        
        async with AsyncSessionLocal() as session:
            stmt = select(AnomalyDetection).where(
                AnomalyDetection.detected_at >= cutoff_time
            )
            
            if symbol:
                stmt = stmt.where(AnomalyDetection.symbol == symbol)
            
            if timeframe:
                stmt = stmt.where(AnomalyDetection.timeframe == timeframe)
            
            # Filter by severity
            severity_order = [QualitySeverity.LOW, QualitySeverity.MEDIUM, QualitySeverity.HIGH, QualitySeverity.CRITICAL]
            min_severity_index = severity_order.index(min_severity)
            allowed_severities = severity_order[min_severity_index:]
            stmt = stmt.where(AnomalyDetection.severity.in_(allowed_severities))
            
            stmt = stmt.order_by(desc(AnomalyDetection.detected_at))
            
            result = await session.execute(stmt)
            return result.scalars().all()


# Global service instance
anomaly_detection_service = AnomalyDetectionService()


def get_anomaly_detection_service() -> AnomalyDetectionService:
    """Get the global anomaly detection service instance."""
    return anomaly_detection_service