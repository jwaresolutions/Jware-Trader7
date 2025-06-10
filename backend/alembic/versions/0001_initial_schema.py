"""Initial database schema

Revision ID: 0001
Revises: 
Create Date: 2025-06-09 10:10:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create enum types
    asset_type_enum = postgresql.ENUM('stock', 'option', 'crypto', 'forex', name='asset_type')
    asset_type_enum.create(op.get_bind())
    
    order_side_enum = postgresql.ENUM('buy', 'sell', name='order_side')
    order_side_enum.create(op.get_bind())
    
    order_type_enum = postgresql.ENUM('market', 'limit', 'stop', 'stop_limit', 'bracket', name='order_type')
    order_type_enum.create(op.get_bind())
    
    order_status_enum = postgresql.ENUM('pending', 'filled', 'cancelled', 'rejected', 'partial', name='order_status')
    order_status_enum.create(op.get_bind())
    
    timeframe_enum = postgresql.ENUM('1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w', '1M', name='timeframe')
    timeframe_enum.create(op.get_bind())

    # Create market_data table
    op.create_table('market_data',
        sa.Column('timestamp', sa.DateTime(timezone=True), nullable=False),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('open', sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column('high', sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column('low', sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column('close', sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column('volume', sa.BigInteger(), nullable=False, server_default='0'),
        sa.Column('vwap', sa.Numeric(precision=12, scale=4)),
        sa.Column('trade_count', sa.Integer()),
        sa.Column('exchange', sa.String(length=10)),
        sa.Column('asset_type', asset_type_enum, nullable=False, server_default='stock'),
        sa.Column('timeframe', timeframe_enum, nullable=False, server_default='1m'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.PrimaryKeyConstraint('timestamp', 'symbol')
    )
    
    # Create indexes for market_data
    op.create_index('idx_market_data_symbol_time', 'market_data', ['symbol', 'timestamp'])
    op.create_index('idx_market_data_asset_type', 'market_data', ['asset_type', 'timestamp'])
    op.create_index('idx_market_data_timeframe', 'market_data', ['timeframe', 'timestamp'])
    op.create_index('idx_market_data_symbol_timeframe', 'market_data', ['symbol', 'timeframe', 'timestamp'])

    # Create strategies table
    op.create_table('strategies',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text()),
        sa.Column('config', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('script', sa.Text()),
        sa.Column('is_active', sa.Boolean(), server_default='false'),
        sa.Column('is_paper', sa.Boolean(), server_default='true'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('user_id', postgresql.UUID(as_uuid=True)),
        sa.UniqueConstraint('name', name='strategies_name_unique')
    )
    
    # Create indexes for strategies
    op.create_index('idx_strategies_active', 'strategies', ['is_active'])
    op.create_index('idx_strategies_user', 'strategies', ['user_id'])

    # Create backtest_results table
    op.create_table('backtest_results',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('strategy_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(length=255)),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=False),
        sa.Column('initial_capital', sa.Numeric(precision=15, scale=2), nullable=False),
        sa.Column('final_capital', sa.Numeric(precision=15, scale=2), nullable=False),
        sa.Column('total_return', sa.Numeric(precision=8, scale=4), nullable=False),
        sa.Column('annual_return', sa.Numeric(precision=8, scale=4)),
        sa.Column('sharpe_ratio', sa.Numeric(precision=8, scale=4)),
        sa.Column('sortino_ratio', sa.Numeric(precision=8, scale=4)),
        sa.Column('max_drawdown', sa.Numeric(precision=8, scale=4)),
        sa.Column('max_drawdown_duration', sa.Integer()),
        sa.Column('volatility', sa.Numeric(precision=8, scale=4)),
        sa.Column('total_trades', sa.Integer(), server_default='0'),
        sa.Column('winning_trades', sa.Integer(), server_default='0'),
        sa.Column('losing_trades', sa.Integer(), server_default='0'),
        sa.Column('win_rate', sa.Numeric(precision=5, scale=4)),
        sa.Column('avg_win', sa.Numeric(precision=12, scale=4)),
        sa.Column('avg_loss', sa.Numeric(precision=12, scale=4)),
        sa.Column('profit_factor', sa.Numeric(precision=8, scale=4)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.ForeignKeyConstraint(['strategy_id'], ['strategies.id'], ondelete='CASCADE')
    )
    
    # Create index for backtest_results
    op.create_index('idx_backtest_strategy', 'backtest_results', ['strategy_id'])

    # Create trades table
    op.create_table('trades',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('strategy_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('backtest_id', postgresql.UUID(as_uuid=True)),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('side', order_side_enum, nullable=False),
        sa.Column('quantity', sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column('entry_price', sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column('exit_price', sa.Numeric(precision=12, scale=4)),
        sa.Column('entry_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('exit_time', sa.DateTime(timezone=True)),
        sa.Column('pnl', sa.Numeric(precision=12, scale=4)),
        sa.Column('pnl_percent', sa.Numeric(precision=8, scale=4)),
        sa.Column('commission', sa.Numeric(precision=8, scale=4), server_default='0'),
        sa.Column('is_paper', sa.Boolean(), server_default='true'),
        sa.Column('order_id', sa.String(length=100)),
        sa.Column('notes', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.ForeignKeyConstraint(['strategy_id'], ['strategies.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['backtest_id'], ['backtest_results.id'], ondelete='CASCADE')
    )
    
    # Create indexes for trades
    op.create_index('idx_trades_strategy', 'trades', ['strategy_id'])
    op.create_index('idx_trades_backtest', 'trades', ['backtest_id'])
    op.create_index('idx_trades_symbol_time', 'trades', ['symbol', 'entry_time'])

    # Create indicators table
    op.create_table('indicators',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('display_name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.Text()),
        sa.Column('parameters', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('formula', sa.Text()),
        sa.Column('category', sa.String(length=50)),
        sa.Column('is_active', sa.Boolean(), server_default='true'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.UniqueConstraint('name', name='indicators_name_unique')
    )

    # Create analyst_data table
    op.create_table('analyst_data',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('analyst_firm', sa.String(length=100)),
        sa.Column('analyst_name', sa.String(length=100)),
        sa.Column('rating', sa.String(length=20)),
        sa.Column('rating_score', sa.Integer()),
        sa.Column('target_price', sa.Numeric(precision=12, scale=4)),
        sa.Column('current_price', sa.Numeric(precision=12, scale=4)),
        sa.Column('published_date', sa.Date()),
        sa.Column('timestamp', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('source', sa.String(length=50)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()'))
    )
    
    # Create index for analyst_data
    op.create_index('idx_analyst_symbol_time', 'analyst_data', ['symbol', 'timestamp'])

    # Create sentiment_data table
    op.create_table('sentiment_data',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('symbol', sa.String(length=20), nullable=False),
        sa.Column('source', sa.String(length=50), nullable=False),
        sa.Column('sentiment_score', sa.Numeric(precision=5, scale=4), nullable=False),
        sa.Column('confidence', sa.Numeric(precision=5, scale=4)),
        sa.Column('text_snippet', sa.Text()),
        sa.Column('url', sa.Text()),
        sa.Column('author', sa.String(length=100)),
        sa.Column('timestamp', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()'))
    )
    
    # Create index for sentiment_data
    op.create_index('idx_sentiment_symbol_time', 'sentiment_data', ['symbol', 'timestamp'])

    # Create user_sessions table
    op.create_table('user_sessions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text('uuid_generate_v4()')),
        sa.Column('session_token', sa.String(length=255), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True)),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('NOW()')),
        sa.Column('last_accessed', sa.DateTime(timezone=True), server_default=sa.text('NOW()'))
    )
    
    # Create index for user_sessions
    op.create_index('idx_user_sessions_token', 'user_sessions', ['session_token'])


def downgrade() -> None:
    # Drop tables in reverse order
    op.drop_table('user_sessions')
    op.drop_table('sentiment_data')
    op.drop_table('analyst_data')
    op.drop_table('indicators')
    op.drop_table('trades')
    op.drop_table('backtest_results')
    op.drop_table('strategies')
    op.drop_table('market_data')
    
    # Drop enum types
    postgresql.ENUM(name='timeframe').drop(op.get_bind())
    postgresql.ENUM(name='order_status').drop(op.get_bind())
    postgresql.ENUM(name='order_type').drop(op.get_bind())
    postgresql.ENUM(name='order_side').drop(op.get_bind())
    postgresql.ENUM(name='asset_type').drop(op.get_bind())