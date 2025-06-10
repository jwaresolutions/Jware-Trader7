"""
Data quality validation service for comprehensive quality assessment of market data.

This service provides:
- Real-time data validation for incoming market data
- Quality metrics calculation and tracking
- Integration with anomaly detection
- Quality reporting and alerting
- Historical quality trend analysis
"""

import asyncio
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any, Tuple, Union
from decimal import Decimal
from dataclasses import dataclass, field
from enum import Enum
import structlog
from statistics import mean, stdev
import json

from sqlalchemy import select, and_, func, desc, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert

from ..core.database import AsyncSessionLocal
from ..core.redis import get_redis_client
from ..core.config import settings
from ..models.market_data import MarketData, BarModel
from ..models.data_quality import (
    DataQualityMetrics, DataQualityIssue, QualityIssueType, QualitySeverity,
    QualityMetricsModel, QualityIssueModel, QualityThresholds, QualityReport
)
from ..models.enums import AssetType, Timeframe
from .anomaly_detection import AnomalyDetectionService, get_anomaly_detection_service

logger = structlog.get_logger()


@dataclass
class ValidationResult:
    """Result of data quality validation."""
    is_valid: bool
    quality_score: float
    issues: List[Dict[str, Any]] = field(default_factory=list)
    metrics: Optional[Dict[str, Any]] = None
    anomalies: List[Dict[str, Any]] = field(default_factory=list)


@dataclass
class QualityValidationConfig:
    """Configuration for quality validation."""
    
    # Validation settings
    enable_realtime_validation: bool = True
    enable_anomaly_detection: bool = True
    enable_quality_metrics: bool = True
    
    # Thresholds
    thresholds: QualityThresholds = field(default_factory=QualityThresholds)
    
    # Alert settings
    enable_alerts: bool = True
    alert_threshold_critical: int = 5
    alert_threshold_high: int = 15
    
    # Cache settings
    cache_quality_metrics: bool = True
    cache_ttl_seconds: int = 300  # 5 minutes
    
    # Batch processing
    batch_size: int = 1000
    batch_timeout_seconds: int = 30


class DataQualityService:
    """Service for comprehensive data quality validation and monitoring."""
    
    def __init__(self, config: Optional[QualityValidationConfig] = None):
        self.config = config or QualityValidationConfig()
        self.anomaly_service: Optional[AnomalyDetectionService] = None
        self.redis_client = None
        self.quality_alerts_sent = set()  # Track alerts to avoid spam
    
    async def initialize(self):
        """Initialize the data quality service."""
        self.redis_client = await get_redis_client()
        self.anomaly_service = get_anomaly_detection_service()
        await self.anomaly_service.initialize()
        
        # Load thresholds from cache or database
        await self._load_quality_thresholds()
        
        logger.info("Data quality service initialized")
    
    async def validate_market_data(
        self,
        data: Union[BarModel, Dict[str, Any]],
        timeframe: Timeframe,
        enable_anomaly_detection: bool = True
    ) -> ValidationResult:
        """
        Validate a single market data record.
        
        Args:
            data: Market data to validate (BarModel or dict)
            timeframe: Data timeframe
            enable_anomaly_detection: Whether to run anomaly detection
            
        Returns:
            Validation result with quality assessment
        """
        # Convert to dict if needed
        if isinstance(data, BarModel):
            data_dict = {
                'symbol': data.symbol,
                'timestamp': data.timestamp,
                'open': float(data.open),
                'high': float(data.high),
                'low': float(data.low),
                'close': float(data.close),
                'volume': data.volume,
                'vwap': float(data.vwap) if data.vwap else None,
                'trade_count': data.trade_count
            }
        else:
            data_dict = data
        
        issues = []
        quality_scores = {
            'completeness': 1.0,
            'accuracy': 1.0,
            'consistency': 1.0,
            'timeliness': 1.0
        }
        
        # Basic data validation
        basic_issues = await self._validate_basic_data_quality(data_dict)
        issues.extend(basic_issues)
        
        # OHLC consistency validation
        ohlc_issues = await self._validate_ohlc_consistency(data_dict)
        issues.extend(ohlc_issues)
        
        # Value range validation
        range_issues = await self._validate_value_ranges(data_dict)
        issues.extend(range_issues)
        
        # Timeliness validation
        timeliness_issues = await self._validate_timeliness(data_dict)
        issues.extend(timeliness_issues)
        
        # Calculate quality scores based on issues
        for issue in issues:
            severity = issue.get('severity', QualitySeverity.LOW)
            category = issue.get('category', 'accuracy')
            
            # Reduce score based on severity
            reduction = {
                QualitySeverity.CRITICAL: 0.4,
                QualitySeverity.HIGH: 0.2,
                QualitySeverity.MEDIUM: 0.1,
                QualitySeverity.LOW: 0.05
            }.get(severity, 0.05)
            
            if category in quality_scores:
                quality_scores[category] = max(0.0, quality_scores[category] - reduction)
        
        # Calculate overall quality score
        overall_quality = mean(quality_scores.values())
        
        # Run anomaly detection if enabled
        anomalies = []
        if enable_anomaly_detection and self.anomaly_service:
            try:
                anomaly_results = await self.anomaly_service.detect_anomalies(
                    symbol=data_dict['symbol'],
                    timeframe=timeframe,
                    timestamp=data_dict['timestamp'],
                    current_data=data_dict
                )
                
                for anomaly in anomaly_results:
                    anomalies.append({
                        'type': anomaly.anomaly_type.value if anomaly.anomaly_type else 'unknown',
                        'severity': anomaly.severity.value,
                        'confidence': anomaly.confidence_score,
                        'description': anomaly.description,
                        'algorithm': anomaly.detection_algorithm.value
                    })
                    
                    # Store anomaly in database
                    await self.anomaly_service.store_anomaly(
                        anomaly, data_dict['symbol'], data_dict['timestamp'], timeframe
                    )
                    
            except Exception as e:
                logger.error(f"Anomaly detection failed for {data_dict['symbol']}: {e}")
        
        # Store quality issues in database
        for issue in issues:
            await self._store_quality_issue(issue, data_dict, timeframe)
        
        # Determine if data is valid
        is_valid = (
            overall_quality >= self.config.thresholds.min_overall_score and
            not any(issue.get('severity') == QualitySeverity.CRITICAL for issue in issues)
        )
        
        return ValidationResult(
            is_valid=is_valid,
            quality_score=overall_quality,
            issues=issues,
            metrics={
                'completeness_score': quality_scores['completeness'],
                'accuracy_score': quality_scores['accuracy'],
                'consistency_score': quality_scores['consistency'],
                'timeliness_score': quality_scores['timeliness'],
                'overall_score': overall_quality
            },
            anomalies=anomalies
        )
    
    async def _validate_basic_data_quality(self, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Validate basic data completeness and format."""
        issues = []
        
        # Required fields
        required_fields = ['symbol', 'timestamp', 'open', 'high', 'low', 'close', 'volume']
        
        for field in required_fields:
            if field not in data or data[field] is None:
                issues.append({
                    'type': QualityIssueType.MISSING_DATA,
                    'severity': QualitySeverity.CRITICAL,
                    'category': 'completeness',
                    'description': f"Missing required field: {field}",
                    'field': field
                })
        
        # Check for zero or negative values where inappropriate
        if data.get('volume', 0) < 0:
            issues.append({
                'type': QualityIssueType.NEGATIVE_VALUES,
                'severity': QualitySeverity.HIGH,
                'category': 'accuracy',
                'description': "Negative volume detected",
                'field': 'volume',
                'value': data.get('volume')
            })
        
        price_fields = ['open', 'high', 'low', 'close']
        for field in price_fields:
            if data.get(field, 0) <= 0:
                issues.append({
                    'type': QualityIssueType.NEGATIVE_VALUES,
                    'severity': QualitySeverity.CRITICAL,
                    'category': 'accuracy',
                    'description': f"Non-positive price in field: {field}",
                    'field': field,
                    'value': data.get(field)
                })
        
        return issues
    
    async def _validate_ohlc_consistency(self, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Validate OHLC price consistency."""
        issues = []
        
        open_price = data.get('open', 0)
        high_price = data.get('high', 0)
        low_price = data.get('low', 0)
        close_price = data.get('close', 0)
        
        if all(p > 0 for p in [open_price, high_price, low_price, close_price]):
            # High should be >= all other prices
            if high_price < max(open_price, low_price, close_price):
                issues.append({
                    'type': QualityIssueType.INCONSISTENT_OHLC,
                    'severity': QualitySeverity.HIGH,
                    'category': 'consistency',
                    'description': f"High price ({high_price}) is not the highest",
                    'values': {
                        'open': open_price,
                        'high': high_price,
                        'low': low_price,
                        'close': close_price
                    }
                })
            
            # Low should be <= all other prices
            if low_price > min(open_price, high_price, close_price):
                issues.append({
                    'type': QualityIssueType.INCONSISTENT_OHLC,
                    'severity': QualitySeverity.HIGH,
                    'category': 'consistency',
                    'description': f"Low price ({low_price}) is not the lowest",
                    'values': {
                        'open': open_price,
                        'high': high_price,
                        'low': low_price,
                        'close': close_price
                    }
                })
        
        return issues
    
    async def _validate_value_ranges(self, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Validate that values are within reasonable ranges."""
        issues = []
        
        # Check for extremely high values (possible data errors)
        max_reasonable_price = 1000000  # $1M per share
        max_reasonable_volume = 10**12  # 1 trillion shares
        
        price_fields = ['open', 'high', 'low', 'close']
        for field in price_fields:
            value = data.get(field, 0)
            if value > max_reasonable_price:
                issues.append({
                    'type': QualityIssueType.OUTLIER,
                    'severity': QualitySeverity.HIGH,
                    'category': 'accuracy',
                    'description': f"Extremely high price in {field}: {value}",
                    'field': field,
                    'value': value,
                    'threshold': max_reasonable_price
                })
        
        volume = data.get('volume', 0)
        if volume > max_reasonable_volume:
            issues.append({
                'type': QualityIssueType.OUTLIER,
                'severity': QualitySeverity.MEDIUM,
                'category': 'accuracy',
                'description': f"Extremely high volume: {volume}",
                'field': 'volume',
                'value': volume,
                'threshold': max_reasonable_volume
            })
        
        return issues
    
    async def _validate_timeliness(self, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Validate data timeliness."""
        issues = []
        
        timestamp = data.get('timestamp')
        if not timestamp:
            return issues
        
        now = datetime.now(timezone.utc)
        
        # Convert to datetime if it's a string
        if isinstance(timestamp, str):
            try:
                timestamp = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
            except ValueError:
                issues.append({
                    'type': QualityIssueType.STALE_DATA,
                    'severity': QualitySeverity.HIGH,
                    'category': 'timeliness',
                    'description': "Invalid timestamp format",
                    'field': 'timestamp',
                    'value': timestamp
                })
                return issues
        
        # Check if data is too old
        age_minutes = (now - timestamp).total_seconds() / 60
        
        if age_minutes > self.config.thresholds.max_data_age_minutes:
            severity = QualitySeverity.HIGH if age_minutes > 60 else QualitySeverity.MEDIUM
            issues.append({
                'type': QualityIssueType.STALE_DATA,
                'severity': severity,
                'category': 'timeliness',
                'description': f"Data is {age_minutes:.1f} minutes old",
                'field': 'timestamp',
                'value': timestamp,
                'age_minutes': age_minutes
            })
        
        # Check if data is from the future (clock skew)
        if timestamp > now + timedelta(minutes=5):
            issues.append({
                'type': QualityIssueType.STALE_DATA,
                'severity': QualitySeverity.MEDIUM,
                'category': 'timeliness',
                'description': "Data timestamp is in the future",
                'field': 'timestamp',
                'value': timestamp
            })
        
        return issues
    
    async def _store_quality_issue(
        self,
        issue: Dict[str, Any],
        data: Dict[str, Any],
        timeframe: Timeframe
    ) -> None:
        """Store quality issue in database."""
        try:
            async with AsyncSessionLocal() as session:
                quality_issue = DataQualityIssue(
                    issue_type=issue['type'],
                    severity=issue['severity'],
                    symbol=data['symbol'],
                    timestamp=data['timestamp'],
                    timeframe=timeframe,
                    asset_type=AssetType.STOCK,
                    description=issue['description'],
                    actual_value=Decimal(str(issue['value'])) if 'value' in issue else None,
                    threshold_value=Decimal(str(issue['threshold'])) if 'threshold' in issue else None,
                    context_data=issue,
                    detection_method="rule_based"
                )
                
                session.add(quality_issue)
                await session.commit()
                
        except Exception as e:
            logger.error(f"Failed to store quality issue: {e}")
    
    async def calculate_quality_metrics(
        self,
        symbol: str,
        timeframe: Timeframe,
        period_start: datetime,
        period_end: datetime
    ) -> Optional[QualityMetricsModel]:
        """Calculate quality metrics for a symbol over a time period."""
        try:
            async with AsyncSessionLocal() as session:
                # Get all data records in the period
                data_stmt = select(MarketData).where(
                    and_(
                        MarketData.symbol == symbol,
                        MarketData.timeframe == timeframe,
                        MarketData.timestamp >= period_start,
                        MarketData.timestamp <= period_end
                    )
                )
                
                data_result = await session.execute(data_stmt)
                data_records = data_result.scalars().all()
                
                if not data_records:
                    return None
                
                # Get quality issues in the period
                issues_stmt = select(DataQualityIssue).where(
                    and_(
                        DataQualityIssue.symbol == symbol,
                        DataQualityIssue.timeframe == timeframe,
                        DataQualityIssue.timestamp >= period_start,
                        DataQualityIssue.timestamp <= period_end
                    )
                )
                
                issues_result = await session.execute(issues_stmt)
                issues = issues_result.scalars().all()
                
                # Calculate metrics
                total_records = len(data_records)
                critical_issues = len([i for i in issues if i.severity == QualitySeverity.CRITICAL])
                high_issues = len([i for i in issues if i.severity == QualitySeverity.HIGH])
                
                # Quality scores (simplified calculation)
                completeness_score = max(0.0, 1.0 - (critical_issues / total_records) if total_records > 0 else 0.0)
                accuracy_score = max(0.0, 1.0 - ((critical_issues + high_issues) / total_records) if total_records > 0 else 0.0)
                consistency_score = max(0.0, 1.0 - (len([i for i in issues if i.issue_type == QualityIssueType.INCONSISTENT_OHLC]) / total_records) if total_records > 0 else 0.0)
                
                # Timeliness calculation
                stale_issues = len([i for i in issues if i.issue_type == QualityIssueType.STALE_DATA])
                timeliness_score = max(0.0, 1.0 - (stale_issues / total_records) if total_records > 0 else 0.0)
                
                overall_score = mean([completeness_score, accuracy_score, consistency_score, timeliness_score])
                
                # Calculate additional metrics
                prices = [float(record.close) for record in data_records if record.close]
                volumes = [record.volume for record in data_records if record.volume]
                
                avg_price = mean(prices) if prices else None
                price_volatility = stdev(prices) if len(prices) > 1 else None
                avg_volume = int(mean(volumes)) if volumes else None
                volume_volatility = stdev(volumes) if len(volumes) > 1 else None
                
                # Create metrics model
                period_duration = period_end - period_start
                measurement_period = f"{period_duration.total_seconds() / 3600:.0f}hours"
                
                metrics = QualityMetricsModel(
                    symbol=symbol,
                    timestamp=period_end,
                    timeframe=timeframe,
                    asset_type=AssetType.STOCK,
                    completeness_score=completeness_score,
                    accuracy_score=accuracy_score,
                    consistency_score=consistency_score,
                    timeliness_score=timeliness_score,
                    overall_score=overall_score,
                    total_records=total_records,
                    valid_records=total_records - len(issues),
                    invalid_records=len(issues),
                    missing_records=0,  # Would need more sophisticated tracking
                    avg_volume=avg_volume,
                    avg_price=avg_price,
                    price_volatility=price_volatility,
                    volume_volatility=volume_volatility,
                    measurement_period=measurement_period
                )
                
                # Store metrics in database
                await self._store_quality_metrics(metrics, session)
                
                return metrics
                
        except Exception as e:
            logger.error(f"Failed to calculate quality metrics for {symbol}: {e}")
            return None
    
    async def _store_quality_metrics(
        self,
        metrics: QualityMetricsModel,
        session: AsyncSession
    ) -> None:
        """Store quality metrics in database."""
        try:
            db_metrics = DataQualityMetrics(
                timestamp=metrics.timestamp,
                symbol=metrics.symbol,
                timeframe=metrics.timeframe,
                asset_type=metrics.asset_type,
                completeness_score=Decimal(str(metrics.completeness_score)),
                accuracy_score=Decimal(str(metrics.accuracy_score)),
                consistency_score=Decimal(str(metrics.consistency_score)),
                timeliness_score=Decimal(str(metrics.timeliness_score)),
                overall_score=Decimal(str(metrics.overall_score)),
                total_records=metrics.total_records,
                valid_records=metrics.valid_records,
                invalid_records=metrics.invalid_records,
                missing_records=metrics.missing_records,
                avg_volume=metrics.avg_volume,
                avg_price=Decimal(str(metrics.avg_price)) if metrics.avg_price else None,
                price_volatility=Decimal(str(metrics.price_volatility)) if metrics.price_volatility else None,
                volume_volatility=Decimal(str(metrics.volume_volatility)) if metrics.volume_volatility else None,
                measurement_period=metrics.measurement_period
            )
            
            session.add(db_metrics)
            await session.commit()
            
        except Exception as e:
            logger.error(f"Failed to store quality metrics: {e}")
            raise
    
    async def generate_quality_report(
        self,
        symbols: List[str],
        start_date: datetime,
        end_date: datetime,
        timeframes: List[Timeframe] = None
    ) -> QualityReport:
        """Generate comprehensive quality report."""
        if timeframes is None:
            timeframes = [Timeframe.ONE_MINUTE, Timeframe.ONE_HOUR, Timeframe.ONE_DAY]
        
        report_id = f"quality_report_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"
        
        # Collect statistics
        total_records = 0
        all_issues = []
        all_anomalies = []
        symbol_metrics = {}
        
        async with AsyncSessionLocal() as session:
            for symbol in symbols:
                for timeframe in timeframes:
                    # Calculate metrics for this symbol/timeframe
                    metrics = await self.calculate_quality_metrics(
                        symbol, timeframe, start_date, end_date
                    )
                    
                    if metrics:
                        total_records += metrics.total_records
                        symbol_key = f"{symbol}_{timeframe.value}"
                        symbol_metrics[symbol_key] = {
                            'completeness': metrics.completeness_score,
                            'accuracy': metrics.accuracy_score,
                            'consistency': metrics.consistency_score,
                            'timeliness': metrics.timeliness_score,
                            'overall': metrics.overall_score
                        }
            
            # Get issues summary
            issues_stmt = select(DataQualityIssue).where(
                and_(
                    DataQualityIssue.symbol.in_(symbols),
                    DataQualityIssue.timeframe.in_(timeframes),
                    DataQualityIssue.timestamp >= start_date,
                    DataQualityIssue.timestamp <= end_date
                )
            ).order_by(desc(DataQualityIssue.detected_at)).limit(50)
            
            issues_result = await session.execute(issues_stmt)
            issues = issues_result.scalars().all()
            
            # Convert to models
            for issue in issues:
                all_issues.append(QualityIssueModel(
                    issue_type=issue.issue_type,
                    severity=issue.severity,
                    symbol=issue.symbol,
                    timestamp=issue.timestamp,
                    timeframe=issue.timeframe,
                    asset_type=issue.asset_type,
                    description=issue.description,
                    actual_value=float(issue.actual_value) if issue.actual_value else None,
                    threshold_value=float(issue.threshold_value) if issue.threshold_value else None,
                    detection_method=issue.detection_method
                ))
        
        # Calculate summary statistics
        critical_issues = len([i for i in all_issues if i.severity == QualitySeverity.CRITICAL])
        high_issues = len([i for i in all_issues if i.severity == QualitySeverity.HIGH])
        medium_issues = len([i for i in all_issues if i.severity == QualitySeverity.MEDIUM])
        low_issues = len([i for i in all_issues if i.severity == QualitySeverity.LOW])
        
        # Calculate average quality scores
        all_scores = list(symbol_metrics.values())
        avg_completeness = mean([s['completeness'] for s in all_scores]) if all_scores else 0.0
        avg_accuracy = mean([s['accuracy'] for s in all_scores]) if all_scores else 0.0
        avg_consistency = mean([s['consistency'] for s in all_scores]) if all_scores else 0.0
        avg_timeliness = mean([s['timeliness'] for s in all_scores]) if all_scores else 0.0
        overall_quality_score = mean([s['overall'] for s in all_scores]) if all_scores else 0.0
        
        return QualityReport(
            report_id=report_id,
            generated_at=datetime.now(timezone.utc),
            period_start=start_date,
            period_end=end_date,
            total_symbols=len(symbols),
            total_records=total_records,
            overall_quality_score=overall_quality_score,
            total_issues=len(all_issues),
            critical_issues=critical_issues,
            high_severity_issues=high_issues,
            medium_severity_issues=medium_issues,
            low_severity_issues=low_issues,
            total_anomalies=len(all_anomalies),
            high_confidence_anomalies=0,  # Would calculate from anomaly service
            avg_completeness=avg_completeness,
            avg_accuracy=avg_accuracy,
            avg_consistency=avg_consistency,
            avg_timeliness=avg_timeliness,
            top_issues=all_issues[:10],
            top_anomalies=[],  # Would get from anomaly service
            symbol_metrics=symbol_metrics
        )
    
    async def _load_quality_thresholds(self) -> None:
        """Load quality thresholds from cache or use defaults."""
        if not self.redis_client:
            return
        
        try:
            cached_thresholds = await self.redis_client.get("quality_thresholds")
            if cached_thresholds:
                threshold_dict = json.loads(cached_thresholds)
                self.config.thresholds = QualityThresholds(**threshold_dict)
                logger.info("Loaded quality thresholds from cache")
        except Exception as e:
            logger.warning(f"Failed to load thresholds from cache: {e}")
    
    async def update_quality_thresholds(self, thresholds: QualityThresholds) -> None:
        """Update quality thresholds and cache them."""
        self.config.thresholds = thresholds
        
        if self.redis_client:
            try:
                await self.redis_client.setex(
                    "quality_thresholds",
                    86400,  # 24 hours
                    json.dumps(thresholds.model_dump())
                )
                logger.info("Updated quality thresholds")
            except Exception as e:
                logger.error(f"Failed to cache thresholds: {e}")


# Global service instance
data_quality_service = DataQualityService()


def get_data_quality_service() -> DataQualityService:
    """Get the global data quality service instance."""
    return data_quality_service