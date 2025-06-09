-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Enable additional useful extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create database user with proper permissions
-- Note: This user is already created via environment variables, this is for reference
-- CREATE USER trading_user WITH PASSWORD 'trading_password';
-- GRANT ALL PRIVILEGES ON DATABASE trading_db TO trading_user;