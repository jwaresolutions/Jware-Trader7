-- Insert default technical indicators
INSERT INTO indicators (name, display_name, description, parameters, category) VALUES
(
    'sma',
    'Simple Moving Average',
    'Calculates the average price over a specified number of periods',
    '{"period": {"type": "integer", "default": 20, "min": 2, "max": 200, "description": "Number of periods for the moving average"}}',
    'trend'
),
(
    'ema',
    'Exponential Moving Average', 
    'Gives more weight to recent prices in the calculation',
    '{"period": {"type": "integer", "default": 20, "min": 2, "max": 200, "description": "Number of periods for the moving average"}}',
    'trend'
),
(
    'rsi',
    'Relative Strength Index',
    'Momentum oscillator that measures the speed and magnitude of price changes',
    '{"period": {"type": "integer", "default": 14, "min": 2, "max": 50, "description": "Number of periods for RSI calculation"}, "overbought": {"type": "number", "default": 70, "min": 50, "max": 90, "description": "Overbought threshold"}, "oversold": {"type": "number", "default": 30, "min": 10, "max": 50, "description": "Oversold threshold"}}',
    'momentum'
),
(
    'macd',
    'MACD',
    'Moving Average Convergence Divergence - trend-following momentum indicator',
    '{"fast_period": {"type": "integer", "default": 12, "min": 2, "max": 50, "description": "Fast EMA period"}, "slow_period": {"type": "integer", "default": 26, "min": 10, "max": 100, "description": "Slow EMA period"}, "signal_period": {"type": "integer", "default": 9, "min": 2, "max": 20, "description": "Signal line EMA period"}}',
    'momentum'
),
(
    'bollinger_bands',
    'Bollinger Bands',
    'Volatility bands placed above and below a moving average',
    '{"period": {"type": "integer", "default": 20, "min": 5, "max": 100, "description": "Moving average period"}, "std_dev": {"type": "number", "default": 2.0, "min": 0.5, "max": 4.0, "description": "Number of standard deviations"}}',
    'volatility'
),
(
    'stochastic',
    'Stochastic Oscillator',
    'Compares closing price to price range over a given time period',
    '{"k_period": {"type": "integer", "default": 14, "min": 5, "max": 50, "description": "K period"}, "d_period": {"type": "integer", "default": 3, "min": 1, "max": 10, "description": "D period"}}',
    'momentum'
),
(
    'atr',
    'Average True Range',
    'Measures market volatility by calculating the average of true ranges',
    '{"period": {"type": "integer", "default": 14, "min": 5, "max": 50, "description": "Number of periods for ATR calculation"}}',
    'volatility'
),
(
    'volume_sma',
    'Volume Simple Moving Average',
    'Simple moving average of trading volume',
    '{"period": {"type": "integer", "default": 20, "min": 5, "max": 100, "description": "Number of periods for volume average"}}',
    'volume'
),
(
    'williams_r',
    'Williams %R',
    'Momentum indicator that measures overbought and oversold levels',
    '{"period": {"type": "integer", "default": 14, "min": 5, "max": 50, "description": "Number of periods for calculation"}}',
    'momentum'
),
(
    'cci',
    'Commodity Channel Index',
    'Measures the variation of a security from its statistical mean',
    '{"period": {"type": "integer", "default": 20, "min": 5, "max": 50, "description": "Number of periods for CCI calculation"}}',
    'momentum'
);

-- Insert sample strategy templates
INSERT INTO strategies (name, description, config, is_active, is_paper) VALUES
(
    'Simple SMA Crossover',
    'Basic strategy using two simple moving averages - buy when fast SMA crosses above slow SMA',
    '{
        "indicators": [
            {"name": "sma", "params": {"period": 10}, "alias": "sma_fast"},
            {"name": "sma", "params": {"period": 30}, "alias": "sma_slow"}
        ],
        "entry_conditions": {
            "buy": "sma_fast > sma_slow and sma_fast[-1] <= sma_slow[-1]",
            "sell": "sma_fast < sma_slow and sma_fast[-1] >= sma_slow[-1]"
        },
        "risk_management": {
            "stop_loss_percent": 2.0,
            "take_profit_percent": 4.0,
            "position_size_percent": 10.0
        },
        "symbols": ["AAPL", "MSFT", "GOOGL"],
        "timeframe": "1h"
    }',
    false,
    true
),
(
    'RSI Mean Reversion',
    'Buy when RSI is oversold and sell when overbought',
    '{
        "indicators": [
            {"name": "rsi", "params": {"period": 14, "overbought": 70, "oversold": 30}, "alias": "rsi"}
        ],
        "entry_conditions": {
            "buy": "rsi < 30 and rsi[-1] >= 30",
            "sell": "rsi > 70 and rsi[-1] <= 70"
        },
        "risk_management": {
            "stop_loss_percent": 1.5,
            "take_profit_percent": 3.0,
            "position_size_percent": 5.0
        },
        "symbols": ["SPY", "QQQ", "IWM"],
        "timeframe": "1d"
    }',
    false,
    true
),
(
    'MACD Trend Following',
    'Enter trades based on MACD signal line crossovers',
    '{
        "indicators": [
            {"name": "macd", "params": {"fast_period": 12, "slow_period": 26, "signal_period": 9}, "alias": "macd"},
            {"name": "sma", "params": {"period": 50}, "alias": "sma_trend"}
        ],
        "entry_conditions": {
            "buy": "macd_line > signal_line and macd_line[-1] <= signal_line[-1] and close > sma_trend",
            "sell": "macd_line < signal_line and macd_line[-1] >= signal_line[-1]"
        },
        "risk_management": {
            "stop_loss_percent": 2.5,
            "take_profit_percent": 5.0,
            "position_size_percent": 8.0
        },
        "symbols": ["TSLA", "AMD", "NVDA"],
        "timeframe": "4h"
    }',
    false,
    true
);

-- Insert some sample market data for testing (Apple stock)
INSERT INTO market_data (timestamp, symbol, open, high, low, close, volume, asset_type, timeframe) VALUES
('2024-01-02 14:30:00+00', 'AAPL', 185.64, 186.95, 185.00, 186.25, 42500000, 'stock', '1d'),
('2024-01-03 14:30:00+00', 'AAPL', 186.25, 187.80, 185.50, 187.15, 38200000, 'stock', '1d'),
('2024-01-04 14:30:00+00', 'AAPL', 187.15, 188.45, 186.20, 186.89, 35800000, 'stock', '1d'),
('2024-01-05 14:30:00+00', 'AAPL', 186.89, 189.20, 186.10, 188.95, 41200000, 'stock', '1d'),
('2024-01-08 14:30:00+00', 'AAPL', 188.95, 190.15, 188.20, 189.78, 39600000, 'stock', '1d'),
('2024-01-09 14:30:00+00', 'AAPL', 189.78, 191.25, 189.45, 190.82, 36900000, 'stock', '1d'),
('2024-01-10 14:30:00+00', 'AAPL', 190.82, 192.40, 190.15, 191.58, 44100000, 'stock', '1d'),
('2024-01-11 14:30:00+00', 'AAPL', 191.58, 193.25, 191.20, 192.75, 47800000, 'stock', '1d'),
('2024-01-12 14:30:00+00', 'AAPL', 192.75, 194.10, 192.30, 193.45, 39200000, 'stock', '1d'),
('2024-01-16 14:30:00+00', 'AAPL', 193.45, 194.80, 192.95, 194.20, 41500000, 'stock', '1d');

-- Insert sample data for other symbols
INSERT INTO market_data (timestamp, symbol, open, high, low, close, volume, asset_type, timeframe) VALUES
('2024-01-02 14:30:00+00', 'MSFT', 374.50, 376.25, 373.80, 375.95, 28500000, 'stock', '1d'),
('2024-01-03 14:30:00+00', 'MSFT', 375.95, 378.40, 375.20, 377.85, 26800000, 'stock', '1d'),
('2024-01-04 14:30:00+00', 'MSFT', 377.85, 379.60, 376.90, 378.45, 24200000, 'stock', '1d'),
('2024-01-05 14:30:00+00', 'MSFT', 378.45, 381.20, 377.80, 380.15, 29400000, 'stock', '1d'),
('2024-01-08 14:30:00+00', 'MSFT', 380.15, 382.95, 379.50, 381.78, 27600000, 'stock', '1d'),
('2024-01-09 14:30:00+00', 'MSFT', 381.78, 384.25, 381.20, 383.42, 25900000, 'stock', '1d'),
('2024-01-10 14:30:00+00', 'MSFT', 383.42, 385.80, 382.95, 384.95, 31200000, 'stock', '1d'),
('2024-01-11 14:30:00+00', 'MSFT', 384.95, 387.40, 384.20, 386.75, 33600000, 'stock', '1d'),
('2024-01-12 14:30:00+00', 'MSFT', 386.75, 388.90, 386.15, 387.82, 28800000, 'stock', '1d'),
('2024-01-16 14:30:00+00', 'MSFT', 387.82, 390.25, 387.30, 389.45, 30100000, 'stock', '1d');

-- Insert sample crypto data
INSERT INTO market_data (timestamp, symbol, open, high, low, close, volume, asset_type, timeframe) VALUES
('2024-01-02 00:00:00+00', 'BTCUSD', 42150.50, 42980.25, 41850.75, 42756.30, 1250000000, 'crypto', '1d'),
('2024-01-03 00:00:00+00', 'BTCUSD', 42756.30, 43450.80, 42520.15, 43287.65, 1180000000, 'crypto', '1d'),
('2024-01-04 00:00:00+00', 'BTCUSD', 43287.65, 44125.40, 42995.20, 43856.90, 1340000000, 'crypto', '1d'),
('2024-01-05 00:00:00+00', 'BTCUSD', 43856.90, 44680.75, 43620.30, 44420.15, 1420000000, 'crypto', '1d'),
('2024-01-08 00:00:00+00', 'BTCUSD', 44420.15, 45250.60, 44180.85, 44895.40, 1390000000, 'crypto', '1d'),
('2024-01-09 00:00:00+00', 'BTCUSD', 44895.40, 45780.25, 44650.70, 45456.80, 1460000000, 'crypto', '1d'),
('2024-01-10 00:00:00+00', 'BTCUSD', 45456.80, 46320.90, 45225.40, 46028.55, 1520000000, 'crypto', '1d'),
('2024-01-11 00:00:00+00', 'BTCUSD', 46028.55, 47125.30, 45890.20, 46785.75, 1680000000, 'crypto', '1d'),
('2024-01-12 00:00:00+00', 'BTCUSD', 46785.75, 47895.40, 46520.85, 47320.60, 1750000000, 'crypto', '1d'),
('2024-01-16 00:00:00+00', 'BTCUSD', 47320.60, 48250.75, 47085.30, 47890.25, 1620000000, 'crypto', '1d');

-- Create views for common queries
CREATE VIEW latest_prices AS
SELECT DISTINCT ON (symbol, asset_type)
    symbol,
    asset_type,
    close as price,
    volume,
    timestamp,
    (close - LAG(close) OVER (PARTITION BY symbol ORDER BY timestamp)) as price_change,
    ((close - LAG(close) OVER (PARTITION BY symbol ORDER BY timestamp)) / LAG(close) OVER (PARTITION BY symbol ORDER BY timestamp)) * 100 as price_change_percent
FROM market_data
ORDER BY symbol, asset_type, timestamp DESC;

CREATE VIEW strategy_performance AS
SELECT 
    s.id,
    s.name,
    s.is_active,
    COUNT(t.id) as total_trades,
    COALESCE(SUM(t.pnl), 0) as total_pnl,
    COALESCE(AVG(t.pnl), 0) as avg_pnl,
    COUNT(CASE WHEN t.pnl > 0 THEN 1 END) as winning_trades,
    COUNT(CASE WHEN t.pnl < 0 THEN 1 END) as losing_trades,
    CASE WHEN COUNT(t.id) > 0 THEN 
        ROUND((COUNT(CASE WHEN t.pnl > 0 THEN 1 END)::decimal / COUNT(t.id)) * 100, 2)
    ELSE 0 END as win_rate
FROM strategies s
LEFT JOIN trades t ON s.id = t.strategy_id
GROUP BY s.id, s.name, s.is_active;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO trading_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO trading_user;