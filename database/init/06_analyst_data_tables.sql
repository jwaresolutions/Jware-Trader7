-- Analyst Data Tables for Week 17 Implementation
-- Supports analyst ratings, consensus calculations, and performance tracking

-- Create analyst rating enums
CREATE TYPE analyst_rating_enum AS ENUM ('strong_buy', 'buy', 'hold', 'sell', 'strong_sell');
CREATE TYPE rating_change_enum AS ENUM ('upgrade', 'downgrade', 'initiate', 'reiterate', 'maintain');

-- Analyst firms and research providers
CREATE TABLE IF NOT EXISTS analyst_firms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) UNIQUE NOT NULL,
    short_name VARCHAR(100),
    
    -- Firm information
    website VARCHAR(255),
    headquarters VARCHAR(255),
    founded_year INTEGER,
    
    -- Performance metrics
    accuracy_score DECIMAL(5, 4),  -- 0.0 to 1.0
    bias_score DECIMAL(5, 4),      -- -1.0 to 1.0 (negative = bearish)
    total_ratings INTEGER DEFAULT 0,
    active_coverage INTEGER DEFAULT 0,
    
    -- Metadata
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Individual analysts
CREATE TABLE IF NOT EXISTS analysts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    firm_id UUID NOT NULL REFERENCES analyst_firms(id),
    
    -- Analyst information
    title VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(50),
    
    -- Performance metrics
    accuracy_score DECIMAL(5, 4),  -- 0.0 to 1.0
    star_rating DECIMAL(3, 2),     -- 1.0 to 5.0
    experience_years INTEGER,
    
    -- Coverage
    sectors_covered JSONB,  -- Array of sectors
    stocks_covered INTEGER DEFAULT 0,
    
    -- Activity
    active BOOLEAN DEFAULT TRUE,
    last_rating_date DATE,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Individual analyst ratings and recommendations
CREATE TABLE IF NOT EXISTS analyst_ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    symbol VARCHAR(50) NOT NULL,
    analyst_id UUID NOT NULL REFERENCES analysts(id),
    firm_id UUID NOT NULL REFERENCES analyst_firms(id),
    
    -- Rating information
    rating analyst_rating_enum NOT NULL,
    previous_rating analyst_rating_enum,
    rating_change rating_change_enum,
    
    -- Price targets
    price_target DECIMAL(12, 4),
    previous_price_target DECIMAL(12, 4),
    price_target_change DECIMAL(12, 4),
    
    -- Context
    current_price DECIMAL(12, 4),  -- Price when rating was issued
    upside_potential DECIMAL(8, 4),  -- Percentage upside to target
    
    -- Rating details
    rating_date DATE NOT NULL,
    headline VARCHAR(500),
    summary TEXT,
    reasoning TEXT,
    
    -- Research report
    report_title VARCHAR(500),
    report_url VARCHAR(1000),
    report_date DATE,
    
    -- Performance tracking
    accuracy_1m DECIMAL(8, 4),   -- 1-month accuracy
    accuracy_3m DECIMAL(8, 4),   -- 3-month accuracy
    accuracy_6m DECIMAL(8, 4),   -- 6-month accuracy
    accuracy_12m DECIMAL(8, 4),  -- 12-month accuracy
    
    -- Metadata
    source VARCHAR(100),  -- Data source
    confidence_level DECIMAL(5, 4),  -- Analyst confidence 0.0-1.0
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Consensus analyst ratings and aggregated data
CREATE TABLE IF NOT EXISTS consensus_ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    symbol VARCHAR(50) UNIQUE NOT NULL,
    
    -- Consensus metrics
    consensus_rating analyst_rating_enum,
    consensus_score DECIMAL(5, 4),  -- Numeric score (1.0=strong_buy, 5.0=strong_sell)
    
    -- Rating distribution
    strong_buy_count INTEGER DEFAULT 0,
    buy_count INTEGER DEFAULT 0,
    hold_count INTEGER DEFAULT 0,
    sell_count INTEGER DEFAULT 0,
    strong_sell_count INTEGER DEFAULT 0,
    total_ratings INTEGER DEFAULT 0,
    
    -- Price targets
    average_price_target DECIMAL(12, 4),
    median_price_target DECIMAL(12, 4),
    high_price_target DECIMAL(12, 4),
    low_price_target DECIMAL(12, 4),
    price_target_count INTEGER DEFAULT 0,
    
    -- Consensus changes
    rating_trend VARCHAR(20),  -- "improving", "deteriorating", "stable"
    ratings_upgrades_1m INTEGER DEFAULT 0,
    ratings_downgrades_1m INTEGER DEFAULT 0,
    
    -- Performance metrics
    average_accuracy DECIMAL(5, 4),
    price_target_accuracy DECIMAL(5, 4),
    
    -- Timestamps
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_update TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Historical consensus rating changes
CREATE TABLE IF NOT EXISTS rating_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    symbol VARCHAR(50) NOT NULL,
    
    -- Historical data point
    date DATE NOT NULL,
    consensus_rating analyst_rating_enum,
    consensus_score DECIMAL(5, 4),
    average_price_target DECIMAL(12, 4),
    total_ratings INTEGER,
    
    -- Price context
    stock_price DECIMAL(12, 4),
    market_cap DECIMAL(20, 2),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_analyst_firms_name ON analyst_firms(name);
CREATE INDEX IF NOT EXISTS idx_analyst_firms_active ON analyst_firms(active);

CREATE INDEX IF NOT EXISTS idx_analysts_firm_id ON analysts(firm_id);
CREATE INDEX IF NOT EXISTS idx_analysts_name ON analysts(name);
CREATE INDEX IF NOT EXISTS idx_analysts_active ON analysts(active);

CREATE INDEX IF NOT EXISTS idx_analyst_ratings_symbol ON analyst_ratings(symbol);
CREATE INDEX IF NOT EXISTS idx_analyst_ratings_analyst_id ON analyst_ratings(analyst_id);
CREATE INDEX IF NOT EXISTS idx_analyst_ratings_firm_id ON analyst_ratings(firm_id);
CREATE INDEX IF NOT EXISTS idx_analyst_ratings_date ON analyst_ratings(rating_date);
CREATE INDEX IF NOT EXISTS idx_analyst_ratings_rating ON analyst_ratings(rating);

CREATE INDEX IF NOT EXISTS idx_consensus_ratings_symbol ON consensus_ratings(symbol);
CREATE INDEX IF NOT EXISTS idx_consensus_ratings_updated ON consensus_ratings(last_updated);

CREATE INDEX IF NOT EXISTS idx_rating_history_symbol ON rating_history(symbol);
CREATE INDEX IF NOT EXISTS idx_rating_history_date ON rating_history(date);

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_analyst_ratings_symbol_date ON analyst_ratings(symbol, rating_date DESC);
CREATE INDEX IF NOT EXISTS idx_analyst_ratings_analyst_latest ON analyst_ratings(analyst_id, rating_date DESC);

-- Update triggers for updated_at columns
CREATE OR REPLACE FUNCTION update_analyst_firms_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_analyst_firms_updated_at
    BEFORE UPDATE ON analyst_firms
    FOR EACH ROW
    EXECUTE FUNCTION update_analyst_firms_updated_at();

CREATE OR REPLACE FUNCTION update_analysts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_analysts_updated_at
    BEFORE UPDATE ON analysts
    FOR EACH ROW
    EXECUTE FUNCTION update_analysts_updated_at();

CREATE OR REPLACE FUNCTION update_analyst_ratings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_analyst_ratings_updated_at
    BEFORE UPDATE ON analyst_ratings
    FOR EACH ROW
    EXECUTE FUNCTION update_analyst_ratings_updated_at();

CREATE OR REPLACE FUNCTION update_consensus_ratings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_consensus_ratings_updated_at
    BEFORE UPDATE ON consensus_ratings
    FOR EACH ROW
    EXECUTE FUNCTION update_consensus_ratings_updated_at();

-- Insert sample analyst firms
INSERT INTO analyst_firms (name, short_name, website, headquarters, founded_year, active) VALUES 
('Goldman Sachs Research', 'Goldman Sachs', 'https://www.goldmansachs.com', 'New York, NY', 1869, true),
('Morgan Stanley Research', 'Morgan Stanley', 'https://www.morganstanley.com', 'New York, NY', 1935, true),
('J.P. Morgan Research', 'JPMorgan', 'https://www.jpmorgan.com', 'New York, NY', 1799, true),
('Bank of America Research', 'BofA', 'https://www.bankofamerica.com', 'Charlotte, NC', 1904, true),
('Citigroup Research', 'Citi', 'https://www.citigroup.com', 'New York, NY', 1812, true),
('Credit Suisse Research', 'Credit Suisse', 'https://www.credit-suisse.com', 'Zurich, Switzerland', 1856, true),
('Deutsche Bank Research', 'Deutsche Bank', 'https://www.db.com', 'Frankfurt, Germany', 1870, true),
('Barclays Research', 'Barclays', 'https://www.barclays.com', 'London, UK', 1690, true),
('UBS Research', 'UBS', 'https://www.ubs.com', 'Zurich, Switzerland', 1862, true),
('Wells Fargo Research', 'Wells Fargo', 'https://www.wellsfargo.com', 'San Francisco, CA', 1852, true)
ON CONFLICT (name) DO NOTHING;

-- Insert sample analysts
DO $$
DECLARE
    firm_ids UUID[];
    firm_id UUID;
BEGIN
    -- Get firm IDs
    SELECT ARRAY(SELECT id FROM analyst_firms LIMIT 10) INTO firm_ids;
    
    -- Insert sample analysts
    IF array_length(firm_ids, 1) > 0 THEN
        INSERT INTO analysts (name, firm_id, title, accuracy_score, star_rating, experience_years, stocks_covered, active) VALUES
        ('John Smith', firm_ids[1], 'Senior Research Analyst', 0.78, 4.2, 12, 25, true),
        ('Sarah Johnson', firm_ids[2], 'Managing Director', 0.82, 4.5, 15, 30, true),
        ('Michael Chen', firm_ids[3], 'Vice President', 0.75, 4.0, 8, 20, true),
        ('Emily Davis', firm_ids[4], 'Senior Analyst', 0.80, 4.3, 10, 22, true),
        ('Robert Wilson', firm_ids[5], 'Research Analyst', 0.73, 3.8, 6, 18, true),
        ('Lisa Martinez', firm_ids[6], 'Senior Research Analyst', 0.79, 4.1, 11, 28, true),
        ('David Brown', firm_ids[7], 'Managing Director', 0.85, 4.7, 18, 35, true),
        ('Jennifer Lee', firm_ids[8], 'Vice President', 0.77, 4.0, 9, 24, true),
        ('Christopher Taylor', firm_ids[9], 'Senior Analyst', 0.81, 4.4, 13, 26, true),
        ('Amanda White', firm_ids[10], 'Research Analyst', 0.74, 3.9, 7, 19, true);
    END IF;
END $$;

-- Insert sample analyst ratings
DO $$
DECLARE
    analyst_ids UUID[];
    firm_ids UUID[];
    symbols TEXT[] := ARRAY['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA', 'NFLX', 'CRM', 'ORCL'];
    symbol TEXT;
    analyst_id UUID;
    firm_id UUID;
    rating_date DATE;
    i INTEGER;
BEGIN
    -- Get analyst and firm IDs
    SELECT ARRAY(SELECT id FROM analysts LIMIT 10) INTO analyst_ids;
    SELECT ARRAY(SELECT firm_id FROM analysts LIMIT 10) INTO firm_ids;
    
    IF array_length(analyst_ids, 1) > 0 THEN
        -- Insert sample ratings for each symbol
        FOREACH symbol IN ARRAY symbols LOOP
            FOR i IN 1..5 LOOP  -- 5 ratings per symbol
                analyst_id := analyst_ids[i];
                firm_id := firm_ids[i];
                rating_date := CURRENT_DATE - (random() * 90)::INTEGER;
                
                INSERT INTO analyst_ratings (
                    symbol, analyst_id, firm_id, rating, price_target, current_price,
                    upside_potential, rating_date, headline, summary
                ) VALUES (
                    symbol,
                    analyst_id,
                    firm_id,
                    CASE (random() * 5)::INTEGER
                        WHEN 0 THEN 'strong_buy'
                        WHEN 1 THEN 'buy'
                        WHEN 2 THEN 'hold'
                        WHEN 3 THEN 'sell'
                        ELSE 'strong_sell'
                    END,
                    CASE symbol
                        WHEN 'AAPL' THEN 160.00 + (random() * 40)
                        WHEN 'MSFT' THEN 300.00 + (random() * 100)
                        WHEN 'GOOGL' THEN 2500.00 + (random() * 500)
                        WHEN 'AMZN' THEN 3000.00 + (random() * 600)
                        WHEN 'TSLA' THEN 200.00 + (random() * 100)
                        WHEN 'META' THEN 250.00 + (random() * 150)
                        WHEN 'NVDA' THEN 400.00 + (random() * 200)
                        WHEN 'NFLX' THEN 350.00 + (random() * 150)
                        WHEN 'CRM' THEN 180.00 + (random() * 80)
                        ELSE 100.00 + (random() * 50)
                    END,
                    CASE symbol
                        WHEN 'AAPL' THEN 150.25
                        WHEN 'MSFT' THEN 305.50
                        WHEN 'GOOGL' THEN 2520.00
                        WHEN 'AMZN' THEN 3100.00
                        WHEN 'TSLA' THEN 195.50
                        WHEN 'META' THEN 285.75
                        WHEN 'NVDA' THEN 450.25
                        WHEN 'NFLX' THEN 380.50
                        WHEN 'CRM' THEN 195.25
                        ELSE 125.00
                    END,
                    (random() * 50) - 25,  -- Random upside between -25% and +25%
                    rating_date,
                    'Sample analyst rating for ' || symbol,
                    'Detailed analysis and recommendation for ' || symbol || ' stock.'
                );
            END LOOP;
        END LOOP;
    END IF;
END $$;

-- Create consensus ratings for sample symbols
DO $$
DECLARE
    symbols TEXT[] := ARRAY['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA'];
    symbol TEXT;
    rating_counts RECORD;
    total_ratings INTEGER;
    consensus_score DECIMAL;
    consensus_rating analyst_rating_enum;
BEGIN
    FOREACH symbol IN ARRAY symbols LOOP
        -- Calculate rating distribution for this symbol
        SELECT 
            COUNT(CASE WHEN rating = 'strong_buy' THEN 1 END) as strong_buy,
            COUNT(CASE WHEN rating = 'buy' THEN 1 END) as buy,
            COUNT(CASE WHEN rating = 'hold' THEN 1 END) as hold,
            COUNT(CASE WHEN rating = 'sell' THEN 1 END) as sell,
            COUNT(CASE WHEN rating = 'strong_sell' THEN 1 END) as strong_sell,
            COUNT(*) as total,
            AVG(price_target) as avg_target,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_target) as median_target,
            MAX(price_target) as high_target,
            MIN(price_target) as low_target
        INTO rating_counts
        FROM analyst_ratings 
        WHERE symbol = symbol AND rating_date >= CURRENT_DATE - INTERVAL '180 days';
        
        IF rating_counts.total > 0 THEN
            -- Calculate consensus score (1.0 = strong buy, 5.0 = strong sell)
            consensus_score := (
                rating_counts.strong_buy * 1.0 +
                rating_counts.buy * 2.0 +
                rating_counts.hold * 3.0 +
                rating_counts.sell * 4.0 +
                rating_counts.strong_sell * 5.0
            ) / rating_counts.total;
            
            -- Determine consensus rating
            consensus_rating := CASE 
                WHEN consensus_score < 1.5 THEN 'strong_buy'
                WHEN consensus_score < 2.5 THEN 'buy'
                WHEN consensus_score < 3.5 THEN 'hold'
                WHEN consensus_score < 4.5 THEN 'sell'
                ELSE 'strong_sell'
            END;
            
            -- Insert consensus rating
            INSERT INTO consensus_ratings (
                symbol, consensus_rating, consensus_score,
                strong_buy_count, buy_count, hold_count, sell_count, strong_sell_count,
                total_ratings, average_price_target, median_price_target,
                high_price_target, low_price_target, price_target_count,
                rating_trend, last_updated
            ) VALUES (
                symbol, consensus_rating, consensus_score,
                rating_counts.strong_buy, rating_counts.buy, rating_counts.hold,
                rating_counts.sell, rating_counts.strong_sell,
                rating_counts.total, rating_counts.avg_target, rating_counts.median_target,
                rating_counts.high_target, rating_counts.low_target, rating_counts.total,
                'stable', NOW()
            ) ON CONFLICT (symbol) DO UPDATE SET
                consensus_rating = EXCLUDED.consensus_rating,
                consensus_score = EXCLUDED.consensus_score,
                strong_buy_count = EXCLUDED.strong_buy_count,
                buy_count = EXCLUDED.buy_count,
                hold_count = EXCLUDED.hold_count,
                sell_count = EXCLUDED.sell_count,
                strong_sell_count = EXCLUDED.strong_sell_count,
                total_ratings = EXCLUDED.total_ratings,
                average_price_target = EXCLUDED.average_price_target,
                median_price_target = EXCLUDED.median_price_target,
                high_price_target = EXCLUDED.high_price_target,
                low_price_target = EXCLUDED.low_price_target,
                price_target_count = EXCLUDED.price_target_count,
                last_updated = NOW();
        END IF;
    END LOOP;
END $$;

-- Function to calculate consensus rating for a symbol
CREATE OR REPLACE FUNCTION calculate_consensus_rating(p_symbol VARCHAR)
RETURNS TABLE (
    consensus_rating analyst_rating_enum,
    consensus_score DECIMAL(5, 4),
    total_ratings INTEGER,
    average_price_target DECIMAL(12, 4)
) AS $$
DECLARE
    rating_counts RECORD;
    calc_consensus_score DECIMAL;
    calc_consensus_rating analyst_rating_enum;
BEGIN
    -- Get latest rating from each analyst (last 6 months)
    SELECT 
        COUNT(CASE WHEN r.rating = 'strong_buy' THEN 1 END) as strong_buy,
        COUNT(CASE WHEN r.rating = 'buy' THEN 1 END) as buy,
        COUNT(CASE WHEN r.rating = 'hold' THEN 1 END) as hold,
        COUNT(CASE WHEN r.rating = 'sell' THEN 1 END) as sell,
        COUNT(CASE WHEN r.rating = 'strong_sell' THEN 1 END) as strong_sell,
        COUNT(*) as total,
        AVG(r.price_target) as avg_target
    INTO rating_counts
    FROM (
        SELECT DISTINCT ON (ar.analyst_id) 
            ar.rating, ar.price_target
        FROM analyst_ratings ar 
        WHERE ar.symbol = UPPER(p_symbol) 
        AND ar.rating_date >= CURRENT_DATE - INTERVAL '180 days'
        ORDER BY ar.analyst_id, ar.rating_date DESC
    ) r;
    
    IF rating_counts.total = 0 THEN
        RETURN;
    END IF;
    
    -- Calculate consensus score
    calc_consensus_score := (
        rating_counts.strong_buy * 1.0 +
        rating_counts.buy * 2.0 +
        rating_counts.hold * 3.0 +
        rating_counts.sell * 4.0 +
        rating_counts.strong_sell * 5.0
    ) / rating_counts.total;
    
    -- Determine consensus rating
    calc_consensus_rating := CASE 
        WHEN calc_consensus_score < 1.5 THEN 'strong_buy'
        WHEN calc_consensus_score < 2.5 THEN 'buy'
        WHEN calc_consensus_score < 3.5 THEN 'hold'
        WHEN calc_consensus_score < 4.5 THEN 'sell'
        ELSE 'strong_sell'
    END;
    
    RETURN QUERY SELECT 
        calc_consensus_rating,
        calc_consensus_score,
        rating_counts.total,
        rating_counts.avg_target;
END;
$$ LANGUAGE plpgsql;

-- Function to get recent rating changes
CREATE OR REPLACE FUNCTION get_recent_rating_changes(
    p_days_back INTEGER DEFAULT 30,
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    symbol VARCHAR(50),
    analyst_name VARCHAR(255),
    firm_name VARCHAR(255),
    rating analyst_rating_enum,
    previous_rating analyst_rating_enum,
    rating_change rating_change_enum,
    price_target DECIMAL(12, 4),
    rating_date DATE,
    headline VARCHAR(500)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ar.symbol,
        a.name as analyst_name,
        af.name as firm_name,
        ar.rating,
        ar.previous_rating,
        ar.rating_change,
        ar.price_target,
        ar.rating_date,
        ar.headline
    FROM analyst_ratings ar
    JOIN analysts a ON ar.analyst_id = a.id
    JOIN analyst_firms af ON ar.firm_id = af.id
    WHERE ar.rating_date >= CURRENT_DATE - p_days_back
    AND ar.rating_change IS NOT NULL
    ORDER BY ar.rating_date DESC, ar.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Comments for documentation
COMMENT ON TABLE analyst_firms IS 'Analyst firms and research providers with performance metrics';
COMMENT ON TABLE analysts IS 'Individual analysts with coverage and performance data';
COMMENT ON TABLE analyst_ratings IS 'Individual analyst ratings and recommendations with price targets';
COMMENT ON TABLE consensus_ratings IS 'Aggregated consensus ratings and statistics by symbol';
COMMENT ON TABLE rating_history IS 'Historical consensus rating changes for trend analysis';

COMMENT ON FUNCTION calculate_consensus_rating IS 'Calculates consensus rating metrics for a given symbol';
COMMENT ON FUNCTION get_recent_rating_changes IS 'Returns recent analyst rating changes with analyst and firm details';

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE ON analyst_firms, analysts, analyst_ratings, consensus_ratings, rating_history TO trading_user;
-- GRANT EXECUTE ON FUNCTION calculate_consensus_rating TO trading_user;
-- GRANT EXECUTE ON FUNCTION get_recent_rating_changes TO trading_user;