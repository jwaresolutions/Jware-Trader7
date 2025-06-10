"""Add data quality tables

Revision ID: 0002
Revises: 0001
Create Date: 2025-06-09 15:37:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '0002'
down_revision: Union[str, None] = '0001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create ENUM types
    quality_issue_type = postgresql.ENUM(
        'missing_data', 'outlier', 'inconsistent_ohlc', 'negative_values',
        'volume_anomaly', 'price_gap', 'duplicate_data', 'stale_data',
        name='qualityissuetype'
    )
    quality_issue_type.create(op.get_bind())
    
    anomaly_type = postgresql.ENUM(
        'price_spike', 'price_drop', 'volume_spike', 'volume_drop',
        'trading_halt', 'unusual_spread', 'pattern_break',
        name='anomalytype'
    )
    anomaly_type.create(op.get_bind())
    
    quality_severity = postgresql.ENUM(
        'low', 'medium', 'high', 'critical',
        name='qualityseverity'
    )
    quality_severity.create(op.get_bind())
    
    # Create data_quality_metrics table
    op.create_table(
        'data_quality_metrics',
        sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column('timestamp', sa.DateTime(timezone=True), nullable=False),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('timeframe', postgresql.ENUM(
            'ONE_MINUTE', 'FIVE_MINUTES', 'FIFTEEN_MINUTES', 'THIRTY_MINUTES',
            'ONE_HOUR', 'FOUR_HOURS', 'ONE_DAY', 'ONE_WEEK', 'ONE_MONTH',
            name='timeframe'
        ), nullable=False),
        sa.Column('asset_type', postgresql.ENUM(
            'STOCK', 'ETF', 'OPTION', 'FUTURE', 'FOREX', 'CRYPTO',
            name='assettype'
        ), nullable=False),
        sa.Column('completeness_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('accuracy_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('consistency_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('timeliness_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('overall_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('total_records', sa.Integer(), nullable=False),
        sa.Column('valid_records', sa.Integer(), nullable=False),
        sa.Column('invalid_records', sa.Integer(), nullable=False),
        sa.Column('missing_records', sa.Integer(), nullable=False),
        sa.Column('avg_volume', sa.BigInteger()),
        sa.Column('avg_price', sa.Numeric(precision=12, scale=4)),
        sa.Column('price_volatility', sa.Numeric(precision=8, scale=6)),
        sa.Column('volume_volatility', sa.Numeric(precision=8, scale=6)),
        sa.Column('measurement_period', sa.String(length=20), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes for data_quality_metrics
    op.create_index('idx_quality_metrics_symbol_time', 'data_quality_metrics', ['symbol', 'timestamp'])
    op.create_index('idx_quality_metrics_timeframe', 'data_quality_metrics', ['timeframe', 'timestamp'])
    op.create_index('idx_quality_metrics_overall_score', 'data_quality_metrics', ['overall_score', 'timestamp'])
    
    # Create data_quality_issues table
    op.create_table(
        'data_quality_issues',
        sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column('issue_type', quality_issue_type, nullable=False),
        sa.Column('severity', quality_severity, nullable=False),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('timestamp', sa.DateTime(timezone=True), nullable=False),
        sa.Column('timeframe', postgresql.ENUM(
            'ONE_MINUTE', 'FIVE_MINUTES', 'FIFTEEN_MINUTES', 'THIRTY_MINUTES',
            'ONE_HOUR', 'FOUR_HOURS', 'ONE_DAY', 'ONE_WEEK', 'ONE_MONTH',
            name='timeframe'
        ), nullable=False),
        sa.Column('asset_type', postgresql.ENUM(
            'STOCK', 'ETF', 'OPTION', 'FUTURE', 'FOREX', 'CRYPTO',
            name='assettype'
        ), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('expected_value', sa.Numeric(precision=12, scale=4)),
        sa.Column('actual_value', sa.Numeric(precision=12, scale=4)),
        sa.Column('threshold_value', sa.Numeric(precision=12, scale=4)),
        sa.Column('context_data', postgresql.JSONB()),
        sa.Column('is_resolved', sa.Boolean(), default=False),
        sa.Column('resolution_method', sa.String(length=100)),
        sa.Column('resolved_at', sa.DateTime(timezone=True)),
        sa.Column('resolved_by', sa.String(length=100)),
        sa.Column('detected_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('detection_method', sa.String(length=100), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes for data_quality_issues
    op.create_index('idx_quality_issues_symbol_time', 'data_quality_issues', ['symbol', 'timestamp'])
    op.create_index('idx_quality_issues_type_severity', 'data_quality_issues', ['issue_type', 'severity'])
    op.create_index('idx_quality_issues_unresolved', 'data_quality_issues', ['is_resolved', 'detected_at'])
    
    # Create anomaly_detections table
    op.create_table(
        'anomaly_detections',
        sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column('anomaly_type', anomaly_type, nullable=False),
        sa.Column('severity', quality_severity, nullable=False),
        sa.Column('confidence_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('timestamp', sa.DateTime(timezone=True), nullable=False),
        sa.Column('timeframe', postgresql.ENUM(
            'ONE_MINUTE', 'FIVE_MINUTES', 'FIFTEEN_MINUTES', 'THIRTY_MINUTES',
            'ONE_HOUR', 'FOUR_HOURS', 'ONE_DAY', 'ONE_WEEK', 'ONE_MONTH',
            name='timeframe'
        ), nullable=False),
        sa.Column('asset_type', postgresql.ENUM(
            'STOCK', 'ETF', 'OPTION', 'FUTURE', 'FOREX', 'CRYPTO',
            name='assettype'
        ), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('baseline_value', sa.Numeric(precision=12, scale=4)),
        sa.Column('anomaly_value', sa.Numeric(precision=12, scale=4)),
        sa.Column('deviation_magnitude', sa.Numeric(precision=8, scale=4)),
        sa.Column('detection_algorithm', sa.String(length=50), nullable=False),
        sa.Column('algorithm_parameters', postgresql.JSONB()),
        sa.Column('context_window_start', sa.DateTime(timezone=True)),
        sa.Column('context_window_end', sa.DateTime(timezone=True)),
        sa.Column('supporting_data', postgresql.JSONB()),
        sa.Column('is_confirmed', sa.Boolean(), default=False),
        sa.Column('false_positive', sa.Boolean(), default=False),
        sa.Column('analyst_notes', sa.Text()),
        sa.Column('detected_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.PrimaryKeyConstraint('id')
    )
    
    # Create indexes for anomaly_detections
    op.create_index('idx_anomaly_symbol_time', 'anomaly_detections', ['symbol', 'timestamp'])
    op.create_index('idx_anomaly_type_severity', 'anomaly_detections', ['anomaly_type', 'severity'])
    op.create_index('idx_anomaly_confidence', 'anomaly_detections', ['confidence_score', 'detected_at'])
    op.create_index('idx_anomaly_unconfirmed', 'anomaly_detections', ['is_confirmed', 'detected_at'])


def downgrade() -> None:
    # Drop tables
    op.drop_table('anomaly_detections')
    op.drop_table('data_quality_issues')
    op.drop_table('data_quality_metrics')
    
    # Drop ENUM types
    op.execute('DROP TYPE IF EXISTS qualityissuetype')
    op.execute('DROP TYPE IF EXISTS anomalytype')
    op.execute('DROP TYPE IF EXISTS qualityseverity')