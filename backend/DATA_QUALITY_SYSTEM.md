# Data Quality Validation and Anomaly Detection System

This document describes the comprehensive data quality validation and anomaly detection system implemented for Week 4 of the trading application.

## Overview

The data quality system provides real-time validation, anomaly detection, quality metrics tracking, and comprehensive reporting for market data. It integrates seamlessly with the existing data ingestion pipeline and historical backfill system.

## Components

### 1. Data Quality Models (`backend/app/models/data_quality.py`)

#### Core Models
- **DataQualityMetrics**: Stores quality metrics over time (completeness, accuracy, consistency, timeliness)
- **DataQualityIssue**: Tracks specific quality issues with severity levels
- **AnomalyDetection**: Records detected anomalies with confidence scores

#### Pydantic Models
- **QualityMetricsModel**: API serialization for quality metrics
- **QualityIssueModel**: API serialization for quality issues
- **AnomalyModel**: API serialization for anomalies
- **QualityThresholds**: Configurable validation thresholds
- **QualityReport**: Comprehensive quality reporting

#### Enums
- **QualityIssueType**: missing_data, outlier, inconsistent_ohlc, negative_values, etc.
- **AnomalyType**: price_spike, volume_spike, trading_halt, etc.
- **QualitySeverity**: low, medium, high, critical

### 2. Data Quality Service (`backend/app/services/data_quality.py`)

#### Core Features
- **Real-time Validation**: Validates incoming market data for quality issues
- **Quality Metrics Calculation**: Computes quality scores across multiple dimensions
- **Integration with Anomaly Detection**: Coordinates with anomaly detection service
- **Threshold Management**: Configurable quality thresholds with Redis caching
- **Quality Reporting**: Generates comprehensive quality reports

#### Validation Categories
1. **Completeness**: Missing data detection
2. **Accuracy**: Value range and format validation
3. **Consistency**: OHLC relationship validation
4. **Timeliness**: Data age and timestamp validation

#### Quality Scoring
- Each category receives a score from 0.0 to 1.0
- Overall quality score is calculated as the mean of category scores
- Configurable thresholds determine pass/fail criteria

### 3. Anomaly Detection Service (`backend/app/services/anomaly_detection.py`)

#### Detection Algorithms
1. **Z-Score Method**: Statistical outlier detection using standard deviations
2. **Interquartile Range (IQR)**: Outlier detection using quartile analysis
3. **Moving Average Deviation**: Trend-based anomaly detection
4. **Future**: Isolation Forest, Statistical Process Control

#### Anomaly Types
- **Price Anomalies**: Unusual price movements (spikes, drops)
- **Volume Anomalies**: Unusual volume patterns
- **Trading Patterns**: Unusual spreads, trading halts

#### Configuration
- Configurable thresholds for each algorithm
- Historical context window (default: 30 days)
- Minimum confidence scores
- Caching for performance optimization

### 4. CLI Tools (`backend/app/cli/data_quality.py`)

#### Commands
```bash
# Validate historical data quality
python -m app.cli.data_quality validate --symbols AAPL MSFT --days-back 7

# Generate quality report
python -m app.cli.data_quality report --start-date 2025-01-01 --end-date 2025-01-31

# Show recent anomalies
python -m app.cli.data_quality anomalies --min-severity high --hours-back 24

# Manage quality thresholds
python -m app.cli.data_quality thresholds --config-file thresholds.json

# Run comprehensive audit
python -m app.cli.data_quality audit --symbols AAPL --fix-issues
```

## Database Schema

### Data Quality Metrics Table
```sql
CREATE TABLE data_quality_metrics (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    timeframe timeframe NOT NULL,
    asset_type assettype NOT NULL,
    completeness_score NUMERIC(5,4) NOT NULL,
    accuracy_score NUMERIC(5,4) NOT NULL,
    consistency_score NUMERIC(5,4) NOT NULL,
    timeliness_score NUMERIC(5,4) NOT NULL,
    overall_score NUMERIC(5,4) NOT NULL,
    total_records INTEGER NOT NULL,
    valid_records INTEGER NOT NULL,
    invalid_records INTEGER NOT NULL,
    missing_records INTEGER NOT NULL,
    -- Additional metrics...
);
```

### Quality Issues Table
```sql
CREATE TABLE data_quality_issues (
    id BIGSERIAL PRIMARY KEY,
    issue_type qualityissuetype NOT NULL,
    severity qualityseverity NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    description TEXT NOT NULL,
    context_data JSONB,
    is_resolved BOOLEAN DEFAULT FALSE,
    -- Additional fields...
);
```

### Anomaly Detections Table
```sql
CREATE TABLE anomaly_detections (
    id BIGSERIAL PRIMARY KEY,
    anomaly_type anomalytype NOT NULL,
    severity qualityseverity NOT NULL,
    confidence_score NUMERIC(5,4) NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    description TEXT NOT NULL,
    detection_algorithm VARCHAR(50) NOT NULL,
    algorithm_parameters JSONB,
    -- Additional fields...
);
```

## Configuration

### Environment Variables
```bash
# Data Quality Settings
DATA_QUALITY_ENABLED=true
DATA_QUALITY_REALTIME_VALIDATION=true
DATA_QUALITY_ANOMALY_DETECTION=true
DATA_QUALITY_MIN_OVERALL_SCORE=0.80
DATA_QUALITY_CACHE_TTL=300

# Anomaly Detection Settings
ANOMALY_PRICE_ZSCORE_THRESHOLD=3.0
ANOMALY_VOLUME_ZSCORE_THRESHOLD=3.0
ANOMALY_MIN_CONFIDENCE=0.7
ANOMALY_CONTEXT_WINDOW_DAYS=30

# Quality Alerts
QUALITY_ALERTS_ENABLED=true
QUALITY_ALERT_WEBHOOK_URL=""
QUALITY_ALERT_EMAIL_RECIPIENTS=""
```

### Quality Thresholds Configuration
```json
{
  "min_completeness_score": 0.95,
  "max_missing_data_percent": 5.0,
  "max_price_deviation_percent": 10.0,
  "max_volume_deviation_percent": 50.0,
  "min_consistency_score": 0.90,
  "max_data_age_minutes": 15,
  "min_timeliness_score": 0.85,
  "min_overall_score": 0.80,
  "price_zscore_threshold": 3.0,
  "volume_zscore_threshold": 3.0,
  "min_anomaly_confidence": 0.8
}
```

## Integration Points

### 1. Historical Backfill Integration
The data quality system integrates with the historical backfill service:

```python
# In BackfillConfig
enable_quality_validation: bool = True
enable_anomaly_detection: bool = False  # Disabled for backfill
quality_score_threshold: float = 0.7

# During backfill validation
validation_result = await quality_service.validate_market_data(
    data_dict, timeframe, enable_anomaly_detection
)
```

### 2. Real-time Data Pipeline
Quality validation can be integrated into real-time data streams:

```python
async def process_market_data(data):
    # Validate incoming data
    validation_result = await data_quality_service.validate_market_data(
        data, timeframe, enable_anomaly_detection=True
    )
    
    if not validation_result.is_valid:
        # Handle quality issues
        await handle_quality_issues(validation_result.issues)
    
    if validation_result.anomalies:
        # Alert on anomalies
        await send_anomaly_alerts(validation_result.anomalies)
```

### 3. WebSocket Streaming
Quality metrics can be streamed to clients:

```python
# Stream quality metrics to dashboard
await websocket_manager.broadcast_quality_metrics({
    'symbol': symbol,
    'quality_score': validation_result.quality_score,
    'issues_count': len(validation_result.issues),
    'anomalies_count': len(validation_result.anomalies)
})
```

## Usage Examples

### 1. Basic Data Validation
```python
from app.services.data_quality import get_data_quality_service

quality_service = get_data_quality_service()
await quality_service.initialize()

# Validate market data
result = await quality_service.validate_market_data(
    data={'symbol': 'AAPL', 'timestamp': datetime.now(), ...},
    timeframe=Timeframe.ONE_MINUTE,
    enable_anomaly_detection=True
)

print(f"Quality Score: {result.quality_score}")
print(f"Issues: {len(result.issues)}")
print(f"Anomalies: {len(result.anomalies)}")
```

### 2. Quality Metrics Calculation
```python
# Calculate quality metrics for a period
metrics = await quality_service.calculate_quality_metrics(
    symbol='AAPL',
    timeframe=Timeframe.ONE_MINUTE,
    period_start=datetime(2025, 1, 1),
    period_end=datetime(2025, 1, 31)
)

print(f"Overall Score: {metrics.overall_score}")
print(f"Completeness: {metrics.completeness_score}")
print(f"Accuracy: {metrics.accuracy_score}")
```

### 3. Anomaly Detection
```python
from app.services.anomaly_detection import get_anomaly_detection_service

anomaly_service = get_anomaly_detection_service()
await anomaly_service.initialize()

# Detect anomalies
anomalies = await anomaly_service.detect_anomalies(
    symbol='AAPL',
    timeframe=Timeframe.ONE_MINUTE,
    timestamp=datetime.now(),
    current_data={'close': 150.0, 'volume': 1000000, ...}
)

for anomaly in anomalies:
    print(f"Anomaly: {anomaly.anomaly_type} ({anomaly.confidence_score})")
```

### 4. Quality Report Generation
```python
# Generate comprehensive report
report = await quality_service.generate_quality_report(
    symbols=['AAPL', 'MSFT', 'GOOGL'],
    start_date=datetime(2025, 1, 1),
    end_date=datetime(2025, 1, 31),
    timeframes=[Timeframe.ONE_MINUTE, Timeframe.ONE_HOUR]
)

print(f"Overall Quality: {report.overall_quality_score}")
print(f"Critical Issues: {report.critical_issues}")
print(f"Total Anomalies: {report.total_anomalies}")
```

## Performance Considerations

### 1. Caching Strategy
- Quality thresholds cached in Redis (24 hours TTL)
- Historical context data cached (5 minutes TTL)
- Quality metrics cached for dashboard display

### 2. Batch Processing
- CLI tools support batch processing with configurable batch sizes
- Async processing for large datasets
- Progress tracking for long-running operations

### 3. Database Optimization
- Proper indexing on symbol, timestamp, and severity columns
- Partitioning considerations for large datasets
- Efficient JSON queries for context data

## Monitoring and Alerting

### 1. Quality Metrics Dashboard
- Real-time quality scores by symbol
- Historical quality trends
- Issue and anomaly counts
- Alert status indicators

### 2. Alert Mechanisms
- Webhook notifications for critical issues
- Email alerts for quality degradation
- Slack/Discord integration options
- Configurable alert thresholds

### 3. Operational Metrics
- System performance metrics
- Processing latency tracking
- Error rates and retry statistics
- Cache hit/miss ratios

## Future Enhancements

### 1. Machine Learning Integration
- Isolation Forest anomaly detection
- Neural network quality scoring
- Predictive quality modeling
- Automated threshold optimization

### 2. Advanced Analytics
- Quality correlation analysis
- Market impact assessment
- Provider quality comparison
- Data lineage tracking

### 3. Automated Remediation
- Automatic data correction
- Provider failover logic
- Quality-based routing
- Self-healing capabilities

## Testing

### 1. Unit Tests
- Individual validation rules
- Anomaly detection algorithms
- Quality metric calculations
- Configuration management

### 2. Integration Tests
- End-to-end validation pipeline
- Database operations
- Cache interactions
- Alert mechanisms

### 3. Performance Tests
- Load testing with high-volume data
- Latency benchmarks
- Memory usage profiling
- Cache performance validation

## Deployment

### 1. Database Migration
```bash
# Run migration to create quality tables
alembic upgrade head
```

### 2. Service Initialization
```python
# Initialize services in application startup
quality_service = get_data_quality_service()
await quality_service.initialize()

anomaly_service = get_anomaly_detection_service()
await anomaly_service.initialize()
```

### 3. Configuration Setup
- Set environment variables for thresholds
- Configure Redis for caching
- Set up alert webhooks/emails
- Initialize quality threshold defaults

This data quality system provides comprehensive monitoring and validation capabilities that ensure high-quality market data throughout the trading application pipeline.