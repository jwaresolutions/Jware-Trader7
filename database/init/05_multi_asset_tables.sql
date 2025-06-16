-- Multi-Asset Trading Tables for Week 16 Implementation
-- Supports stock, options, and cryptocurrency trading

-- Create asset type enum
CREATE TYPE asset_type_enum AS ENUM ('stock', 'option', 'crypto', 'forex');
CREATE TYPE option_type_enum AS ENUM ('call', 'put');
CREATE TYPE option_style_enum AS ENUM ('american', 'european');
CREATE TYPE crypto_type_enum AS ENUM ('spot', 'futures', 'perpetual');
CREATE TYPE trading_session_enum AS ENUM ('regular', 'pre_market', 'after_hours', 'extended');

-- Asset information table supporting multiple asset types
CREATE TABLE IF NOT EXISTS asset_info (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    symbol VARCHAR(50) UNIQUE NOT NULL,
    asset_type asset_type_enum NOT NULL,
    
    -- Basic asset information
    name VARCHAR(255),
    exchange VARCHAR(50),
    currency VARCHAR(10) DEFAULT 'USD',
    
    -- Trading information
    tradable BOOLEAN DEFAULT TRUE,
    marginable BOOLEAN DEFAULT FALSE,
    shortable BOOLEAN DEFAULT FALSE,
    
    -- Market data precision
    tick_size DECIMAL(10, 8) DEFAULT 0.01,
    lot_size DECIMAL(12, 4) DEFAULT 1,
    min_order_size DECIMAL(12, 4) DEFAULT 1,
    max_order_size DECIMAL(12, 4),
    
    -- Stock-specific fields
    sector VARCHAR(100),
    industry VARCHAR(100),
    market_cap DECIMAL(20, 2),
    shares_outstanding DECIMAL(20, 2),
    
    -- Options-specific fields
    underlying_symbol VARCHAR(50),
    option_type option_type_enum,
    strike_price DECIMAL(12, 4),
    expiration_date DATE,
    option_style option_style_enum DEFAULT 'american',
    multiplier DECIMAL(10, 2) DEFAULT 100,
    
    -- Crypto-specific fields
    crypto_type crypto_type_enum,
    base_asset VARCHAR(20),
    quote_asset VARCHAR(20),
    
    -- Trading sessions (JSON array of supported sessions)
    trading_sessions TEXT,
    
    -- Market data fields
    last_price DECIMAL(12, 4),
    bid_price DECIMAL(12, 4),
    ask_price DECIMAL(12, 4),
    volume DECIMAL(20, 2),
    open_price DECIMAL(12, 4),
    high_price DECIMAL(12, 4),
    low_price DECIMAL(12, 4),
    prev_close DECIMAL(12, 4),
    
    -- Derived market data
    change DECIMAL(12, 4),
    change_percent DECIMAL(8, 4),
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_price_update TIMESTAMPTZ
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_asset_info_symbol ON asset_info(symbol);
CREATE INDEX IF NOT EXISTS idx_asset_info_asset_type ON asset_info(asset_type);
CREATE INDEX IF NOT EXISTS idx_asset_info_tradable ON asset_info(tradable);
CREATE INDEX IF NOT EXISTS idx_asset_info_underlying ON asset_info(underlying_symbol);
CREATE INDEX IF NOT EXISTS idx_asset_info_expiration ON asset_info(expiration_date);
CREATE INDEX IF NOT EXISTS idx_asset_info_crypto_pair ON asset_info(base_asset, quote_asset);
CREATE INDEX IF NOT EXISTS idx_asset_info_sector ON asset_info(sector);
CREATE INDEX IF NOT EXISTS idx_asset_info_exchange ON asset_info(exchange);

-- Create composite index for option chains
CREATE INDEX IF NOT EXISTS idx_option_chain ON asset_info(underlying_symbol, expiration_date, option_type, strike_price)
WHERE asset_type = 'option';

-- Update trigger for updated_at
CREATE OR REPLACE FUNCTION update_asset_info_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_asset_info_updated_at
    BEFORE UPDATE ON asset_info
    FOR EACH ROW
    EXECUTE FUNCTION update_asset_info_updated_at();

-- Enhanced orders table to support multi-asset trading
-- (Extends existing orders table with asset_type field)
DO $$
BEGIN
    -- Add asset_type column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' AND column_name = 'asset_type'
    ) THEN
        ALTER TABLE orders ADD COLUMN asset_type asset_type_enum DEFAULT 'stock';
    END IF;
    
    -- Add option-specific fields
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' AND column_name = 'underlying_symbol'
    ) THEN
        ALTER TABLE orders ADD COLUMN underlying_symbol VARCHAR(50);
        ALTER TABLE orders ADD COLUMN option_type option_type_enum;
        ALTER TABLE orders ADD COLUMN strike_price DECIMAL(12, 4);
        ALTER TABLE orders ADD COLUMN expiration_date DATE;
    END IF;
    
    -- Add crypto-specific fields
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' AND column_name = 'base_asset'
    ) THEN
        ALTER TABLE orders ADD COLUMN base_asset VARCHAR(20);
        ALTER TABLE orders ADD COLUMN quote_asset VARCHAR(20);
    END IF;
END $$;

-- Enhanced positions table to support multi-asset trading
DO $$
BEGIN
    -- Add asset_type column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'positions' AND column_name = 'asset_type'
    ) THEN
        ALTER TABLE positions ADD COLUMN asset_type asset_type_enum DEFAULT 'stock';
    END IF;
    
    -- Add option-specific fields
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'positions' AND column_name = 'underlying_symbol'
    ) THEN
        ALTER TABLE positions ADD COLUMN underlying_symbol VARCHAR(50);
        ALTER TABLE positions ADD COLUMN option_type option_type_enum;
        ALTER TABLE positions ADD COLUMN strike_price DECIMAL(12, 4);
        ALTER TABLE positions ADD COLUMN expiration_date DATE;
        ALTER TABLE positions ADD COLUMN multiplier DECIMAL(10, 2) DEFAULT 100;
    END IF;
    
    -- Add crypto-specific fields
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'positions' AND column_name = 'base_asset'
    ) THEN
        ALTER TABLE positions ADD COLUMN base_asset VARCHAR(20);
        ALTER TABLE positions ADD COLUMN quote_asset VARCHAR(20);
    END IF;
END $$;

-- Asset validation rules table
CREATE TABLE IF NOT EXISTS asset_validation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_type asset_type_enum NOT NULL,
    exchange VARCHAR(50),
    
    -- Trading constraints
    min_price DECIMAL(12, 4),
    max_price DECIMAL(12, 4),
    min_quantity DECIMAL(12, 4),
    max_quantity DECIMAL(12, 4),
    tick_size DECIMAL(10, 8),
    lot_size DECIMAL(12, 4),
    
    -- Margin requirements
    margin_requirement DECIMAL(8, 4), -- As percentage (0.25 = 25%)
    day_trading_margin DECIMAL(8, 4),
    
    -- Session constraints
    supported_sessions TEXT, -- JSON array
    
    -- Risk constraints
    max_position_concentration DECIMAL(8, 4), -- Max % of portfolio
    volatility_adjustment DECIMAL(8, 4),
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(asset_type, exchange)
);

-- Insert default validation rules
INSERT INTO asset_validation_rules (
    asset_type, min_price, max_price, tick_size, lot_size, 
    margin_requirement, supported_sessions, max_position_concentration
) VALUES 
(
    'stock', 0.01, 10000.00, 0.01, 1, 
    0.25, '["regular", "pre_market", "after_hours"]', 0.30
),
(
    'option', 0.01, 1000.00, 0.01, 1, 
    1.00, '["regular"]', 0.20
),
(
    'crypto', 0.00000001, 1000000.00, 0.00000001, 0.00000001, 
    0.50, '["regular", "extended"]', 0.40
)
ON CONFLICT (asset_type, exchange) DO NOTHING;

-- Sample asset data for testing
INSERT INTO asset_info (
    symbol, asset_type, name, exchange, tradable, marginable, shortable,
    sector, industry, tick_size, lot_size, min_order_size,
    last_price, bid_price, ask_price, volume, change, change_percent
) VALUES 
(
    'AAPL', 'stock', 'Apple Inc.', 'NASDAQ', true, true, true,
    'Technology', 'Consumer Electronics', 0.01, 1, 1,
    150.25, 150.23, 150.27, 45678920, 1.25, 0.84
),
(
    'MSFT', 'stock', 'Microsoft Corporation', 'NASDAQ', true, true, true,
    'Technology', 'Software', 0.01, 1, 1,
    305.50, 305.48, 305.52, 23456780, -2.15, -0.70
),
(
    'GOOGL', 'stock', 'Alphabet Inc.', 'NASDAQ', true, true, true,
    'Technology', 'Internet Services', 0.01, 1, 1,
    2520.00, 2519.50, 2520.50, 1234567, 35.00, 1.41
),
(
    'TSLA', 'stock', 'Tesla Inc.', 'NASDAQ', true, true, false,
    'Technology', 'Electric Vehicles', 0.01, 1, 1,
    195.50, 195.25, 195.75, 87654321, -5.25, -2.62
),
(
    'BTCUSD', 'crypto', 'Bitcoin', 'COINBASE', true, false, false,
    NULL, NULL, 0.01, 0.00000001, 0.00000001,
    43250.50, 43248.00, 43253.00, 12345.67, 825.25, 1.95
),
(
    'ETHUSD', 'crypto', 'Ethereum', 'COINBASE', true, false, false,
    NULL, NULL, 0.01, 0.00000001, 0.00000001,
    2650.75, 2649.50, 2652.00, 23456.78, -45.50, -1.69
)
ON CONFLICT (symbol) DO NOTHING;

-- Sample option data
INSERT INTO asset_info (
    symbol, asset_type, name, underlying_symbol, option_type, strike_price, 
    expiration_date, multiplier, tradable, tick_size, lot_size, min_order_size,
    last_price, bid_price, ask_price, change, change_percent
) VALUES 
(
    'AAPL240315C00150000', 'option', 'AAPL Mar 15 2024 $150 Call', 
    'AAPL', 'call', 150.00, '2024-03-15', 100, true, 0.01, 1, 1,
    3.25, 3.20, 3.30, 0.15, 4.84
),
(
    'AAPL240315P00150000', 'option', 'AAPL Mar 15 2024 $150 Put', 
    'AAPL', 'put', 150.00, '2024-03-15', 100, true, 0.01, 1, 1,
    2.75, 2.70, 2.80, -0.25, -8.33
),
(
    'MSFT240315C00300000', 'option', 'MSFT Mar 15 2024 $300 Call', 
    'MSFT', 'call', 300.00, '2024-03-15', 100, true, 0.01, 1, 1,
    8.50, 8.40, 8.60, 0.75, 9.68
)
ON CONFLICT (symbol) DO NOTHING;

-- Create indexes on enhanced tables
CREATE INDEX IF NOT EXISTS idx_orders_asset_type ON orders(asset_type);
CREATE INDEX IF NOT EXISTS idx_orders_underlying ON orders(underlying_symbol);
CREATE INDEX IF NOT EXISTS idx_positions_asset_type ON positions(asset_type);
CREATE INDEX IF NOT EXISTS idx_positions_underlying ON positions(underlying_symbol);

-- Update validation rules trigger
CREATE OR REPLACE FUNCTION update_validation_rules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validation_rules_updated_at
    BEFORE UPDATE ON asset_validation_rules
    FOR EACH ROW
    EXECUTE FUNCTION update_validation_rules_updated_at();

-- Function to get asset trading rules
CREATE OR REPLACE FUNCTION get_asset_trading_rules(p_asset_type asset_type_enum, p_exchange VARCHAR DEFAULT NULL)
RETURNS TABLE (
    min_price DECIMAL(12, 4),
    max_price DECIMAL(12, 4),
    tick_size DECIMAL(10, 8),
    lot_size DECIMAL(12, 4),
    margin_requirement DECIMAL(8, 4),
    supported_sessions TEXT,
    max_position_concentration DECIMAL(8, 4)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        r.min_price,
        r.max_price,
        r.tick_size,
        r.lot_size,
        r.margin_requirement,
        r.supported_sessions,
        r.max_position_concentration
    FROM asset_validation_rules r
    WHERE r.asset_type = p_asset_type
    AND (p_exchange IS NULL OR r.exchange = p_exchange OR r.exchange IS NULL)
    ORDER BY r.exchange NULLS LAST
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- Function to validate asset for trading
CREATE OR REPLACE FUNCTION validate_asset_for_trading(
    p_symbol VARCHAR,
    p_asset_type asset_type_enum,
    p_quantity DECIMAL,
    p_side VARCHAR
) RETURNS TABLE (
    valid BOOLEAN,
    tradable BOOLEAN,
    reasons TEXT[]
) AS $$
DECLARE
    asset_record asset_info%ROWTYPE;
    rules_record RECORD;
    validation_reasons TEXT[] := '{}';
    is_valid BOOLEAN := true;
BEGIN
    -- Get asset information
    SELECT * INTO asset_record
    FROM asset_info
    WHERE symbol = UPPER(p_symbol) AND asset_type = p_asset_type;
    
    IF NOT FOUND THEN
        RETURN QUERY SELECT false, false, ARRAY['Asset not found'];
        RETURN;
    END IF;
    
    -- Check if asset is tradable
    IF NOT asset_record.tradable THEN
        is_valid := false;
        validation_reasons := validation_reasons || 'Asset is not tradable';
    END IF;
    
    -- Get trading rules
    SELECT * INTO rules_record
    FROM get_asset_trading_rules(p_asset_type, asset_record.exchange);
    
    -- Validate quantity
    IF p_quantity < COALESCE(asset_record.min_order_size, rules_record.lot_size, 1) THEN
        is_valid := false;
        validation_reasons := validation_reasons || 'Quantity below minimum';
    END IF;
    
    IF asset_record.max_order_size IS NOT NULL AND p_quantity > asset_record.max_order_size THEN
        is_valid := false;
        validation_reasons := validation_reasons || 'Quantity above maximum';
    END IF;
    
    -- Check short selling
    IF LOWER(p_side) = 'sell' AND NOT COALESCE(asset_record.shortable, false) THEN
        is_valid := false;
        validation_reasons := validation_reasons || 'Asset is not shortable';
    END IF;
    
    -- Option-specific validations
    IF p_asset_type = 'option' THEN
        IF asset_record.expiration_date IS NOT NULL 
           AND asset_record.expiration_date <= CURRENT_DATE + INTERVAL '1 day' THEN
            validation_reasons := validation_reasons || 'Option expires soon';
        END IF;
    END IF;
    
    RETURN QUERY SELECT is_valid, asset_record.tradable, validation_reasons;
END;
$$ LANGUAGE plpgsql;

-- Comments for documentation
COMMENT ON TABLE asset_info IS 'Multi-asset information table supporting stocks, options, and cryptocurrency';
COMMENT ON TABLE asset_validation_rules IS 'Trading rules and constraints for different asset types';
COMMENT ON FUNCTION get_asset_trading_rules IS 'Returns trading rules for a specific asset type and exchange';
COMMENT ON FUNCTION validate_asset_for_trading IS 'Validates if an asset can be traded with given parameters';

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE ON asset_info TO trading_user;
-- GRANT SELECT ON asset_validation_rules TO trading_user;
-- GRANT EXECUTE ON FUNCTION get_asset_trading_rules TO trading_user;
-- GRANT EXECUTE ON FUNCTION validate_asset_for_trading TO trading_user;