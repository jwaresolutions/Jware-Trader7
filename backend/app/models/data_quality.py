"""
Data quality models for tracking and storing quality metrics and anomalies.
"""

from sqlalchemy import Column, String, Numeric, BigInteger, Integer, DateTime, Boolean, Text, Index
from sqlalchemy.dialects.postgresql import ENUM, JSONB
from sqlalchemy.ext.declarative import declarative_base
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, Dict, Any, List
from datetime import datetime
from enum import Enum
from decimal import Decimal

from .base import Base
from .enums import AssetType, Timeframe

class QualityIssueType(str, Enum):
    """Types of data quality issues."""
    MISSING_DATA = "missing_data"
    OUTLIER = "outlier"
    INCONSISTENT_OHLC = "inconsistent_ohlc"
    NEGATIVE_VALUES = "negative_values"
    VOLUME_ANOMALY = "volume_anomaly"
    PRICE_GAP = "price_gap"
    DUPLICATE_DATA = "duplicate_data"
    STALE_DATA = "stale_data"


class AnomalyType(str, Enum):
    """Types of anomalies detected."""
    PRICE_SPIKE = "price_spike"
    PRICE_DROP = "price_drop"
    VOLUME_SPIKE = "volume_spike"
    VOLUME_DROP = "volume_drop"
    TRADING_HALT = "trading_halt"
    UNUSUAL_SPREAD = "unusual_spread"
    PATTERN_BREAK = "pattern_break"


class QualitySeverity(str, Enum):
    """Severity levels for quality issues."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class DataQualityMetrics(Base):
    """Model for storing data quality metrics over time."""
    
    __tablename__ = "data_quality_metrics"
    
    # Primary key
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    
    # Time and symbol information
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)
    symbol = Column(String(20), nullable=False, index=True)
    timeframe = Column(ENUM(Timeframe), nullable=False)
    asset_type = Column(ENUM(AssetType), nullable=False, default=AssetType.STOCK)
    
    # Quality metrics
    completeness_score = Column(Numeric(5, 4), nullable=False)  # 0.0 to 1.0
    accuracy_score = Column(Numeric(5, 4), nullable=False)      # 0.0 to 1.0
    consistency_score = Column(Numeric(5, 4), nullable=False)   # 0.0 to 1.0
    timeliness_score = Column(Numeric(5, 4), nullable=False)    # 0.0 to 1.0
    overall_score = Column(Numeric(5, 4), nullable=False)       # 0.0 to 1.0
    
    # Counts
    total_records = Column(Integer, nullable=False, default=0)
    valid_records = Column(Integer, nullable=False, default=0)
    invalid_records = Column(Integer, nullable=False, default=0)
    missing_records = Column(Integer, nullable=False, default=0)
    
    # Additional metrics
    avg_volume = Column(BigInteger)
    avg_price = Column(Numeric(12, 4))
    price_volatility = Column(Numeric(8, 6))  # Standard deviation
    volume_volatility = Column(Numeric(8, 6))
    
    # Metadata
    measurement_period = Column(String(20), nullable=False)  # e.g., "1hour", "1day"
    created_at = Column(DateTime(timezone=True), server_default="NOW()")
    
    # Indexes for performance
    __table_args__ = (
        Index('idx_quality_metrics_symbol_time', 'symbol', 'timestamp'),
        Index('idx_quality_metrics_timeframe', 'timeframe', 'timestamp'),
        Index('idx_quality_metrics_overall_score', 'overall_score', 'timestamp'),
    )
    
    def __repr__(self):
        return f"<DataQualityMetrics({self.symbol}, {self.timestamp}, {self.overall_score})>"


class DataQualityIssue(Base):
    """Model for tracking specific data quality issues."""
    
    __tablename__ = "data_quality_issues"
    
    # Primary key
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    
    # Issue identification
    issue_type = Column(ENUM(QualityIssueType), nullable=False)
    severity = Column(ENUM(QualitySeverity), nullable=False)
    
    # Data identification
    symbol = Column(String(20), nullable=False, index=True)
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)
    timeframe = Column(ENUM(Timeframe), nullable=False)
    asset_type = Column(ENUM(AssetType), nullable=False, default=AssetType.STOCK)
    
    # Issue details
    description = Column(Text, nullable=False)
    expected_value = Column(Numeric(12, 4))
    actual_value = Column(Numeric(12, 4))
    threshold_value = Column(Numeric(12, 4))
    
    # Additional context
    context_data = Column(JSONB)  # Store additional context as JSON
    
    # Resolution tracking
    is_resolved = Column(Boolean, default=False)
    resolution_method = Column(String(100))
    resolved_at = Column(DateTime(timezone=True))
    resolved_by = Column(String(100))
    
    # Metadata
    detected_at = Column(DateTime(timezone=True), server_default="NOW()")
    detection_method = Column(String(100), nullable=False)  # e.g., "statistical", "rule_based"
    
    # Indexes
    __table_args__ = (
        Index('idx_quality_issues_symbol_time', 'symbol', 'timestamp'),
        Index('idx_quality_issues_type_severity', 'issue_type', 'severity'),
        Index('idx_quality_issues_unresolved', 'is_resolved', 'detected_at'),
    )
    
    def __repr__(self):
        return f"<DataQualityIssue({self.symbol}, {self.issue_type}, {self.severity})>"


class AnomalyDetection(Base):
    """Model for storing detected anomalies."""
    
    __tablename__ = "anomaly_detections"
    
    # Primary key
    id = Column(BigInteger, primary_key=True, autoincrement=True)
    
    # Anomaly identification
    anomaly_type = Column(ENUM(AnomalyType), nullable=False)
    severity = Column(ENUM(QualitySeverity), nullable=False)
    confidence_score = Column(Numeric(5, 4), nullable=False)  # 0.0 to 1.0
    
    # Data identification
    symbol = Column(String(20), nullable=False, index=True)
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)
    timeframe = Column(ENUM(Timeframe), nullable=False)
    asset_type = Column(ENUM(AssetType), nullable=False, default=AssetType.STOCK)
    
    # Anomaly details
    description = Column(Text, nullable=False)
    baseline_value = Column(Numeric(12, 4))  # Expected/normal value
    anomaly_value = Column(Numeric(12, 4))   # Actual anomalous value
    deviation_magnitude = Column(Numeric(8, 4))  # How many standard deviations
    
    # Detection algorithm details
    detection_algorithm = Column(String(50), nullable=False)  # e.g., "zscore", "iqr", "isolation_forest"
    algorithm_parameters = Column(JSONB)  # Store algorithm parameters
    
    # Context and supporting data
    context_window_start = Column(DateTime(timezone=True))
    context_window_end = Column(DateTime(timezone=True))
    supporting_data = Column(JSONB)  # Additional context data
    
    # Follow-up tracking
    is_confirmed = Column(Boolean, default=False)
    false_positive = Column(Boolean, default=False)
    analyst_notes = Column(Text)
    
    # Metadata
    detected_at = Column(DateTime(timezone=True), server_default="NOW()")
    
    # Indexes
    __table_args__ = (
        Index('idx_anomaly_symbol_time', 'symbol', 'timestamp'),
        Index('idx_anomaly_type_severity', 'anomaly_type', 'severity'),
        Index('idx_anomaly_confidence', 'confidence_score', 'detected_at'),
        Index('idx_anomaly_unconfirmed', 'is_confirmed', 'detected_at'),
    )
    
    def __repr__(self):
        return f"<AnomalyDetection({self.symbol}, {self.anomaly_type}, {self.confidence_score})>"


# Pydantic models for API serialization and validation

class QualityMetricsModel(BaseModel):
    """Pydantic model for quality metrics validation."""
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        json_encoders={
            Decimal: lambda v: float(v),
            datetime: lambda v: v.isoformat()
        }
    )
    
    symbol: str = Field(..., description="Symbol identifier")
    timestamp: datetime = Field(..., description="Metrics timestamp")
    timeframe: Timeframe = Field(..., description="Data timeframe")
    asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")
    
    completeness_score: float = Field(..., ge=0.0, le=1.0, description="Data completeness score")
    accuracy_score: float = Field(..., ge=0.0, le=1.0, description="Data accuracy score")
    consistency_score: float = Field(..., ge=0.0, le=1.0, description="Data consistency score")
    timeliness_score: float = Field(..., ge=0.0, le=1.0, description="Data timeliness score")
    overall_score: float = Field(..., ge=0.0, le=1.0, description="Overall quality score")
    
    total_records: int = Field(..., ge=0, description="Total number of records")
    valid_records: int = Field(..., ge=0, description="Number of valid records")
    invalid_records: int = Field(..., ge=0, description="Number of invalid records")
    missing_records: int = Field(..., ge=0, description="Number of missing records")
    
    avg_volume: Optional[int] = Field(None, description="Average volume")
    avg_price: Optional[float] = Field(None, description="Average price")
    price_volatility: Optional[float] = Field(None, description="Price volatility")
    volume_volatility: Optional[float] = Field(None, description="Volume volatility")
    
    measurement_period: str = Field(..., description="Measurement period")


class QualityIssueModel(BaseModel):
    """Pydantic model for quality issue validation."""
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        json_encoders={
            Decimal: lambda v: float(v),
            datetime: lambda v: v.isoformat()
        }
    )
    
    issue_type: QualityIssueType = Field(..., description="Type of quality issue")
    severity: QualitySeverity = Field(..., description="Issue severity")
    symbol: str = Field(..., description="Symbol identifier")
    timestamp: datetime = Field(..., description="Issue timestamp")
    timeframe: Timeframe = Field(..., description="Data timeframe")
    asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")
    
    description: str = Field(..., description="Issue description")
    expected_value: Optional[float] = Field(None, description="Expected value")
    actual_value: Optional[float] = Field(None, description="Actual value")
    threshold_value: Optional[float] = Field(None, description="Threshold value")
    
    context_data: Optional[Dict[str, Any]] = Field(None, description="Additional context")
    detection_method: str = Field(..., description="Detection method used")


class AnomalyModel(BaseModel):
    """Pydantic model for anomaly validation."""
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        json_encoders={
            Decimal: lambda v: float(v),
            datetime: lambda v: v.isoformat()
        }
    )
    
    anomaly_type: AnomalyType = Field(..., description="Type of anomaly")
    severity: QualitySeverity = Field(..., description="Anomaly severity")
    confidence_score: float = Field(..., ge=0.0, le=1.0, description="Detection confidence")
    
    symbol: str = Field(..., description="Symbol identifier")
    timestamp: datetime = Field(..., description="Anomaly timestamp")
    timeframe: Timeframe = Field(..., description="Data timeframe")
    asset_type: AssetType = Field(AssetType.STOCK, description="Asset type")
    
    description: str = Field(..., description="Anomaly description")
    baseline_value: Optional[float] = Field(None, description="Expected/normal value")
    anomaly_value: Optional[float] = Field(None, description="Anomalous value")
    deviation_magnitude: Optional[float] = Field(None, description="Deviation magnitude")
    
    detection_algorithm: str = Field(..., description="Detection algorithm used")
    algorithm_parameters: Optional[Dict[str, Any]] = Field(None, description="Algorithm parameters")
    supporting_data: Optional[Dict[str, Any]] = Field(None, description="Supporting context data")


class QualityThresholds(BaseModel):
    """Configurable thresholds for data quality validation."""
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    # Completeness thresholds
    min_completeness_score: float = Field(0.95, ge=0.0, le=1.0)
    max_missing_data_percent: float = Field(5.0, ge=0.0, le=100.0)
    
    # Accuracy thresholds
    max_price_deviation_percent: float = Field(10.0, ge=0.0)
    max_volume_deviation_percent: float = Field(50.0, ge=0.0)
    
    # Consistency thresholds
    min_consistency_score: float = Field(0.90, ge=0.0, le=1.0)
    
    # Timeliness thresholds
    max_data_age_minutes: int = Field(15, ge=1)
    min_timeliness_score: float = Field(0.85, ge=0.0, le=1.0)
    
    # Overall quality thresholds
    min_overall_score: float = Field(0.80, ge=0.0, le=1.0)
    
    # Anomaly detection thresholds
    price_zscore_threshold: float = Field(3.0, ge=1.0)
    volume_zscore_threshold: float = Field(3.0, ge=1.0)
    min_anomaly_confidence: float = Field(0.8, ge=0.0, le=1.0)
    
    # Alert thresholds
    critical_issue_threshold: int = Field(10, ge=1)
    high_severity_threshold: int = Field(25, ge=1)


class QualityReport(BaseModel):
    """Comprehensive quality report model."""
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        json_encoders={datetime: lambda v: v.isoformat()}
    )
    
    # Report metadata
    report_id: str = Field(..., description="Unique report identifier")
    generated_at: datetime = Field(..., description="Report generation timestamp")
    period_start: datetime = Field(..., description="Report period start")
    period_end: datetime = Field(..., description="Report period end")
    
    # Summary statistics
    total_symbols: int = Field(..., description="Total symbols analyzed")
    total_records: int = Field(..., description="Total records analyzed")
    overall_quality_score: float = Field(..., ge=0.0, le=1.0, description="Overall quality score")
    
    # Issue summaries
    total_issues: int = Field(..., description="Total quality issues found")
    critical_issues: int = Field(..., description="Critical issues count")
    high_severity_issues: int = Field(..., description="High severity issues count")
    medium_severity_issues: int = Field(..., description="Medium severity issues count")
    low_severity_issues: int = Field(..., description="Low severity issues count")
    
    # Anomaly summaries
    total_anomalies: int = Field(..., description="Total anomalies detected")
    high_confidence_anomalies: int = Field(..., description="High confidence anomalies")
    
    # Quality metrics by category
    avg_completeness: float = Field(..., ge=0.0, le=1.0, description="Average completeness score")
    avg_accuracy: float = Field(..., ge=0.0, le=1.0, description="Average accuracy score")
    avg_consistency: float = Field(..., ge=0.0, le=1.0, description="Average consistency score")
    avg_timeliness: float = Field(..., ge=0.0, le=1.0, description="Average timeliness score")
    
    # Top issues and anomalies
    top_issues: List[QualityIssueModel] = Field(default_factory=list, description="Top quality issues")
    top_anomalies: List[AnomalyModel] = Field(default_factory=list, description="Top anomalies")
    
    # Symbol-specific metrics
    symbol_metrics: Dict[str, Dict[str, float]] = Field(default_factory=dict, description="Per-symbol metrics")