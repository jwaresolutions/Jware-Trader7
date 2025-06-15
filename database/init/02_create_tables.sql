-- Create enum types
CREATE TYPE asset_type AS ENUM ('stock', 'option', 'crypto', 'forex');
CREATE TYPE order_side AS ENUM ('buy', 'sell');
CREATE TYPE order_type AS ENUM ('market', 'limit', 'stop', 'stop_limit', 'bracket');
CREATE TYPE order_status AS ENUM ('pending', 'filled', 'cancelled', 'rejected', 'partial');
CREATE TYPE timeframe AS ENUM ('1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w', '1M');

-- Market data table (TimescaleDB hypertable)
CREATE TABLE market_data (
    timestamp TIMESTAMPTZ NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    open DECIMAL(12, 4) NOT NULL,
    high DECIMAL(12, 4) NOT NULL,
    low DECIMAL(12, 4) NOT NULL,
    close DECIMAL(12, 4) NOT NULL,
    volume BIGINT NOT NULL DEFAULT 0,
    vwap DECIMAL(12, 4),
    trade_count INTEGER,
    exchange VARCHAR(10),
    asset_type asset_type NOT NULL DEFAULT 'stock',
    timeframe timeframe NOT NULL DEFAULT '1m',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Convert to hypertable for time-series optimization
SELECT create_hypertable('market_data', 'timestamp', chunk_time_interval => INTERVAL '1 day');

-- Create indexes for optimal query performance
CREATE INDEX idx_market_data_symbol_time ON market_data (symbol, timestamp DESC);
CREATE INDEX idx_market_data_asset_type ON market_data (asset_type, timestamp DESC);
CREATE INDEX idx_market_data_timeframe ON market_data (timeframe, timestamp DESC);
CREATE INDEX idx_market_data_symbol_timeframe ON market_data (symbol, timeframe, timestamp DESC);

-- Strategies table
CREATE TABLE strategies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    config JSONB NOT NULL,
    script TEXT,
    is_active BOOLEAN DEFAULT false,
    is_paper BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    user_id UUID, -- For future multi-user support
    CONSTRAINT strategies_name_unique UNIQUE (name)
);

-- Backtest results table
CREATE TABLE backtest_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    strategy_id UUID NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
    name VARCHAR(255),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    initial_capital DECIMAL(15, 2) NOT NULL,
    final_capital DECIMAL(15, 2) NOT NULL,
    total_return DECIMAL(8, 4) NOT NULL,
    annual_return DECIMAL(8, 4),
    sharpe_ratio DECIMAL(8, 4),
    sortino_ratio DECIMAL(8, 4),
    max_drawdown DECIMAL(8, 4),
    max_drawdown_duration INTEGER,
    volatility DECIMAL(8, 4),
    total_trades INTEGER DEFAULT 0,
    winning_trades INTEGER DEFAULT 0,
    losing_trades INTEGER DEFAULT 0,
    win_rate DECIMAL(5, 4),
    avg_win DECIMAL(12, 4),
    avg_loss DECIMAL(12, 4),
    profit_factor DECIMAL(8, 4),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trades table (for both backtests and live trading)
CREATE TABLE trades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    strategy_id UUID NOT NULL REFERENCES strategies(id) ON DELETE CASCADE,
    backtest_id UUID REFERENCES backtest_results(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    side order_side NOT NULL,
    quantity DECIMAL(12, 4) NOT NULL,
    entry_price DECIMAL(12, 4) NOT NULL,
    exit_price DECIMAL(12, 4),
    entry_time TIMESTAMPTZ NOT NULL,
    exit_time TIMESTAMPTZ,
    pnl DECIMAL(12, 4),
    pnl_percent DECIMAL(8, 4),
    commission DECIMAL(8, 4) DEFAULT 0,
    is_paper BOOLEAN DEFAULT true,
    order_id VARCHAR(100), -- External broker order ID
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Technical indicators configuration
CREATE TABLE indicators (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    parameters JSONB NOT NULL,
    formula TEXT,
    category VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT indicators_name_unique UNIQUE (name)
);

-- Analyst data table
CREATE TABLE analyst_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    symbol VARCHAR(20) NOT NULL,
    analyst_firm VARCHAR(100),
    analyst_name VARCHAR(100),
    rating VARCHAR(20), -- Strong Buy, Buy, Hold, Sell, Strong Sell
    rating_score INTEGER, -- 1-5 scale
    target_price DECIMAL(12, 4),
    current_price DECIMAL(12, 4),
    published_date DATE,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    source VARCHAR(50)
);

-- Sentiment data table
CREATE TABLE sentiment_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    symbol VARCHAR(20) NOT NULL,
    source VARCHAR(50) NOT NULL, -- twitter, reddit, news, etc.
    sentiment_score DECIMAL(5, 4) NOT NULL, -- -1 to 1 scale
    confidence DECIMAL(5, 4), -- 0 to 1 scale
    text_snippet TEXT,
    url TEXT,
    author VARCHAR(100),
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- User sessions for authentication (future use)
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_token TEXT NOT NULL,
    user_id UUID,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_accessed TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_strategies_active ON strategies (is_active);
CREATE INDEX idx_strategies_user ON strategies (user_id);
CREATE INDEX idx_backtest_strategy ON backtest_results (strategy_id);
CREATE INDEX idx_trades_strategy ON trades (strategy_id);
CREATE INDEX idx_trades_backtest ON trades (backtest_id);
CREATE INDEX idx_trades_symbol_time ON trades (symbol, entry_time DESC);
CREATE INDEX idx_analyst_symbol_time ON analyst_data (symbol, timestamp DESC);
CREATE INDEX idx_sentiment_symbol_time ON sentiment_data (symbol, timestamp DESC);
CREATE INDEX idx_user_sessions_token ON user_sessions (session_token);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add updated_at trigger to strategies table
CREATE TRIGGER update_strategies_updated_at
    BEFORE UPDATE ON strategies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Add updated_at trigger to user_sessions table
CREATE TRIGGER update_user_sessions_updated_at
    BEFORE UPDATE ON user_sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Create data retention policy for market data (keep 2 years)
SELECT add_retention_policy('market_data', INTERVAL '2 years');

-- Create continuous aggregates for common queries
CREATE MATERIALIZED VIEW market_data_1h
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', timestamp) AS timestamp,
    symbol,
    asset_type,
    first(open, timestamp) AS open,
    max(high) AS high,
    min(low) AS low,
    last(close, timestamp) AS close,
    sum(volume) AS volume,
    avg(vwap) AS vwap
FROM market_data
WHERE timeframe = '1m'
GROUP BY time_bucket('1 hour', timestamp), symbol, asset_type;

CREATE MATERIALIZED VIEW market_data_1d
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 day', timestamp) AS timestamp,
    symbol,
    asset_type,
    first(open, timestamp) AS open,
    max(high) AS high,
    min(low) AS low,
    last(close, timestamp) AS close,
    sum(volume) AS volume,
    avg(vwap) AS vwap
FROM market_data
WHERE timeframe = '1m'
GROUP BY time_bucket('1 day', timestamp), symbol, asset_type;

-- Create refresh policies for continuous aggregates
SELECT add_continuous_aggregate_policy('market_data_1h',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour');

SELECT add_continuous_aggregate_policy('market_data_1d',
    start_offset => INTERVAL '3 days',
    end_offset => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 day');