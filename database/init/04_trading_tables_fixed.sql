-- Trading Integration Tables for Phase 7
-- Order Management and Position Tracking

-- First create users table if it doesn't exist
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trading account types (create only if not exists)
DO $$ BEGIN
    CREATE TYPE trading_mode AS ENUM ('paper', 'live');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE account_status AS ENUM ('active', 'suspended', 'closed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Order types and statuses (create only if not exists)
DO $$ BEGIN
    CREATE TYPE order_type_enum AS ENUM ('market', 'limit', 'stop', 'stop_limit', 'bracket');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_side_enum AS ENUM ('buy', 'sell');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_status_enum AS ENUM ('pending', 'submitted', 'filled', 'partially_filled', 'cancelled', 'rejected', 'expired');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_time_in_force AS ENUM ('day', 'gtc', 'ioc', 'fok');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Position status (create only if not exists)
DO $$ BEGIN
    CREATE TYPE position_side AS ENUM ('long', 'short', 'flat');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Trading accounts table
CREATE TABLE IF NOT EXISTS trading_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    account_type trading_mode NOT NULL DEFAULT 'paper',
    status account_status NOT NULL DEFAULT 'active',
    broker VARCHAR(50) NOT NULL DEFAULT 'alpaca',
    account_number VARCHAR(100),
    api_key_hash VARCHAR(255), -- Encrypted API key
    secret_key_hash VARCHAR(255), -- Encrypted secret key
    base_url VARCHAR(255),
    
    -- Account balances (for paper trading)
    initial_balance DECIMAL(15, 2) DEFAULT 100000.00,
    current_balance DECIMAL(15, 2) DEFAULT 100000.00,
    buying_power DECIMAL(15, 2) DEFAULT 100000.00,
    equity DECIMAL(15, 2) DEFAULT 100000.00,
    
    -- Risk management settings
    max_position_size DECIMAL(10, 4) DEFAULT 0.10, -- Max 10% per position
    daily_loss_limit DECIMAL(15, 2) DEFAULT 5000.00,
    max_open_positions INTEGER DEFAULT 10,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_sync_at TIMESTAMPTZ
);

-- Add unique constraint only if it doesn't exist
DO $$ BEGIN
    ALTER TABLE trading_accounts ADD CONSTRAINT unique_user_account_type UNIQUE (user_id, account_type);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    strategy_id UUID REFERENCES strategies(id) ON DELETE SET NULL,
    
    -- Order identification
    broker_order_id VARCHAR(100), -- External broker order ID
    client_order_id VARCHAR(100) UNIQUE,
    
    -- Order details
    symbol VARCHAR(20) NOT NULL,
    asset_type asset_type NOT NULL DEFAULT 'stock',
    side order_side_enum NOT NULL,
    order_type order_type_enum NOT NULL,
    time_in_force order_time_in_force DEFAULT 'day',
    
    -- Quantities and prices
    quantity DECIMAL(12, 4) NOT NULL,
    filled_quantity DECIMAL(12, 4) DEFAULT 0,
    remaining_quantity DECIMAL(12, 4),
    
    -- Price levels
    limit_price DECIMAL(12, 4),
    stop_price DECIMAL(12, 4),
    trail_amount DECIMAL(12, 4),
    trail_percent DECIMAL(8, 4),
    
    -- Bracket order fields
    take_profit_price DECIMAL(12, 4),
    stop_loss_price DECIMAL(12, 4),
    parent_order_id UUID REFERENCES orders(id),
    
    -- Order status and execution
    status order_status_enum NOT NULL DEFAULT 'pending',
    avg_fill_price DECIMAL(12, 4),
    commission DECIMAL(8, 4) DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,
    filled_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    
    -- Order metadata
    notes TEXT,
    tags JSONB
);

-- Add constraints only if they don't exist
DO $$ BEGIN
    ALTER TABLE orders ADD CONSTRAINT positive_quantity CHECK (quantity > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE orders ADD CONSTRAINT valid_limit_price CHECK (limit_price IS NULL OR limit_price > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE orders ADD CONSTRAINT valid_stop_price CHECK (stop_price IS NULL OR stop_price > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Fills/Executions table
CREATE TABLE IF NOT EXISTS order_fills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    broker_fill_id VARCHAR(100),
    
    quantity DECIMAL(12, 4) NOT NULL,
    price DECIMAL(12, 4) NOT NULL,
    commission DECIMAL(8, 4) DEFAULT 0,
    
    executed_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add constraints
DO $$ BEGIN
    ALTER TABLE order_fills ADD CONSTRAINT positive_fill_quantity CHECK (quantity > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE order_fills ADD CONSTRAINT positive_fill_price CHECK (price > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Positions table
CREATE TABLE IF NOT EXISTS positions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    strategy_id UUID REFERENCES strategies(id) ON DELETE SET NULL,
    
    symbol VARCHAR(20) NOT NULL,
    asset_type asset_type NOT NULL DEFAULT 'stock',
    side position_side NOT NULL DEFAULT 'flat',
    
    -- Position quantities
    quantity DECIMAL(12, 4) NOT NULL DEFAULT 0,
    available_quantity DECIMAL(12, 4) NOT NULL DEFAULT 0,
    
    -- Cost basis and P&L
    avg_entry_price DECIMAL(12, 4),
    cost_basis DECIMAL(15, 2),
    market_value DECIMAL(15, 2),
    unrealized_pnl DECIMAL(15, 2) DEFAULT 0,
    realized_pnl DECIMAL(15, 2) DEFAULT 0,
    
    -- Current market data
    current_price DECIMAL(12, 4),
    last_price_update TIMESTAMPTZ,
    
    -- Position management
    stop_loss_price DECIMAL(12, 4),
    take_profit_price DECIMAL(12, 4),
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);

-- Add constraints
DO $$ BEGIN
    ALTER TABLE positions ADD CONSTRAINT unique_account_symbol UNIQUE (account_id, symbol);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE positions ADD CONSTRAINT valid_avg_entry_price CHECK (avg_entry_price IS NULL OR avg_entry_price > 0);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Position history for tracking changes
CREATE TABLE IF NOT EXISTS position_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    position_id UUID NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
    
    -- Snapshot of position at point in time
    quantity_before DECIMAL(12, 4),
    quantity_after DECIMAL(12, 4),
    avg_price_before DECIMAL(12, 4),
    avg_price_after DECIMAL(12, 4),
    
    -- Change details
    change_type VARCHAR(20) NOT NULL, -- 'open', 'increase', 'decrease', 'close'
    change_quantity DECIMAL(12, 4),
    change_price DECIMAL(12, 4),
    
    -- Related order
    order_id UUID REFERENCES orders(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Risk events log
CREATE TABLE IF NOT EXISTS risk_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID NOT NULL REFERENCES trading_accounts(id) ON DELETE CASCADE,
    
    event_type VARCHAR(50) NOT NULL, -- 'position_limit', 'daily_loss', 'margin_call', etc.
    severity VARCHAR(20) NOT NULL, -- 'warning', 'critical', 'emergency'
    
    description TEXT,
    data JSONB,
    
    resolved BOOLEAN DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance (only if they don't exist)
CREATE INDEX IF NOT EXISTS idx_trading_accounts_user ON trading_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_trading_accounts_type ON trading_accounts(account_type);

CREATE INDEX IF NOT EXISTS idx_orders_account ON orders(account_id);
CREATE INDEX IF NOT EXISTS idx_orders_strategy ON orders(strategy_id);
CREATE INDEX IF NOT EXISTS idx_orders_symbol ON orders(symbol);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_broker_id ON orders(broker_order_id);

CREATE INDEX IF NOT EXISTS idx_order_fills_order ON order_fills(order_id);
CREATE INDEX IF NOT EXISTS idx_order_fills_executed ON order_fills(executed_at DESC);

CREATE INDEX IF NOT EXISTS idx_positions_account ON positions(account_id);
CREATE INDEX IF NOT EXISTS idx_positions_strategy ON positions(strategy_id);
CREATE INDEX IF NOT EXISTS idx_positions_symbol ON positions(symbol);
CREATE INDEX IF NOT EXISTS idx_positions_side ON positions(side);
CREATE INDEX IF NOT EXISTS idx_positions_updated ON positions(updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_position_history_position ON position_history(position_id);
CREATE INDEX IF NOT EXISTS idx_position_history_created ON position_history(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_risk_events_account ON risk_events(account_id);
CREATE INDEX IF NOT EXISTS idx_risk_events_type ON risk_events(event_type);
CREATE INDEX IF NOT EXISTS idx_risk_events_severity ON risk_events(severity);
CREATE INDEX IF NOT EXISTS idx_risk_events_resolved ON risk_events(resolved, created_at DESC);

-- Add updated_at triggers (only if they don't exist)
DO $$ BEGIN
    CREATE TRIGGER update_trading_accounts_updated_at
        BEFORE UPDATE ON trading_accounts
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TRIGGER update_orders_updated_at
        BEFORE UPDATE ON orders
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TRIGGER update_positions_updated_at
        BEFORE UPDATE ON positions
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add constraint function to ensure remaining_quantity is calculated correctly
CREATE OR REPLACE FUNCTION update_order_remaining_quantity()
RETURNS TRIGGER AS $$
BEGIN
    NEW.remaining_quantity = NEW.quantity - NEW.filled_quantity;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
    CREATE TRIGGER update_order_remaining_quantity_trigger
        BEFORE INSERT OR UPDATE ON orders
        FOR EACH ROW
        EXECUTE FUNCTION update_order_remaining_quantity();
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;