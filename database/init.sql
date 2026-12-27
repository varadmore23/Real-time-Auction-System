-- Initialize auction database schema
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    firebase_uid VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255),
    profile_image_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    suspended_until TIMESTAMP,
    suspension_reason TEXT,
    banned_at TIMESTAMP,
    is_verified_seller BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status VARCHAR(20),
    id_front_url TEXT,
    id_back_url TEXT,
    selfie_with_id_url TEXT,
    verification_notes TEXT,
    verified_at TIMESTAMP,
    verified_by_admin_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Auctions table
CREATE TABLE IF NOT EXISTS auctions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    starting_price DECIMAL(10,2) NOT NULL,
    current_price DECIMAL(10,2) NOT NULL,
    end_time TIMESTAMP NOT NULL,
    seller_id UUID NOT NULL REFERENCES users(id),
    status VARCHAR(20) NOT NULL,
    winner_id UUID,
    winner_name VARCHAR(50),
    image_url TEXT,
    locked_until TIMESTAMP,
    is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    flagged_reason TEXT,
    flagged_at TIMESTAMP,
    flagged_by_admin_id UUID,
    fraud_risk_score INTEGER,
    reverse_matches TEXT,
    is_stock_image BOOLEAN DEFAULT FALSE,
    is_duplicate BOOLEAN DEFAULT FALSE,
    image_validation_status VARCHAR(20) DEFAULT 'pending',
    validated_at TIMESTAMP,
    validated_by_admin_id UUID,
    image_validation_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Bids table
CREATE TABLE IF NOT EXISTS bids (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auction_id UUID REFERENCES auctions(id),
    bidder_id UUID REFERENCES users(id),
    amount DECIMAL(10,2) NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    logical_timestamp INTEGER NOT NULL,
    server_id INTEGER NOT NULL
);

-- Server coordination table
CREATE TABLE IF NOT EXISTS server_state (
    server_id INTEGER PRIMARY KEY,
    is_coordinator BOOLEAN DEFAULT FALSE,
    logical_clock INTEGER DEFAULT 0,
    last_heartbeat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'ACTIVE'
);

-- Transaction log for 2PC
CREATE TABLE IF NOT EXISTS transaction_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id VARCHAR(100) NOT NULL,
    server_id INTEGER NOT NULL,
    operation VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL,
    data JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Replication log
CREATE TABLE IF NOT EXISTS replication_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operation_id VARCHAR(100) NOT NULL,
    server_id INTEGER NOT NULL,
    operation_type VARCHAR(50) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    record_id UUID,
    data JSONB,
    logical_timestamp INTEGER NOT NULL,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_auctions_end_time ON auctions(end_time);
CREATE INDEX IF NOT EXISTS idx_bids_auction_id ON bids(auction_id);
CREATE INDEX IF NOT EXISTS idx_auctions_status_end_time ON auctions(status, end_time);
CREATE INDEX IF NOT EXISTS idx_bids_auction_amount ON bids(auction_id, amount DESC);
CREATE INDEX IF NOT EXISTS idx_bids_bidder_id ON bids(bidder_id);
CREATE INDEX IF NOT EXISTS idx_bids_timestamp ON bids(timestamp);
CREATE INDEX IF NOT EXISTS idx_transaction_log_transaction_id ON transaction_log(transaction_id);
CREATE INDEX IF NOT EXISTS idx_replication_log_operation_id ON replication_log(operation_id);

-- Wallet system enums (drop and recreate to ensure clean state)
DROP TYPE IF EXISTS transaction_type CASCADE;
DROP TYPE IF EXISTS transaction_status CASCADE;

CREATE TYPE transaction_type AS ENUM (
    'DEPOSIT',
    'WITHDRAWAL',
    'LISTING_FEE',
    'LISTING_FEE_CREDIT',
    'PROCESSING_FEE',
    'AUCTION_PAYOUT',
    'REFUND'
);

CREATE TYPE transaction_status AS ENUM (
    'PENDING',
    'SUCCESS',
    'FAILED',
    'CANCELLED'
);

-- Wallet table
CREATE TABLE IF NOT EXISTS wallet (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT wallet_balance_positive CHECK (balance >= 0)
);

-- Wallet transactions table
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_id UUID NOT NULL REFERENCES wallet(id) ON DELETE CASCADE,
    transaction_type transaction_type NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    balance_before DECIMAL(12,2) NOT NULL,
    balance_after DECIMAL(12,2) NOT NULL,
    transaction_status transaction_status NOT NULL DEFAULT 'PENDING',
    description TEXT,
    reference_id UUID,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transaction_amount_positive CHECK (amount > 0)
);

-- Indexes for wallet tables
CREATE INDEX IF NOT EXISTS idx_wallet_user_id ON wallet(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_wallet_id ON wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_created_at ON wallet_transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_type ON wallet_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_reference_id ON wallet_transactions(reference_id);

-- User messages table for notifications
CREATE TABLE IF NOT EXISTS user_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    subject VARCHAR(255),
    content TEXT NOT NULL,
    message_type VARCHAR(50) NOT NULL,
    auction_id UUID REFERENCES auctions(id) ON DELETE SET NULL,
    report_id UUID,
    status VARCHAR(50) NOT NULL DEFAULT 'UNREAD',
    read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_messages_user_id ON user_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_user_messages_read ON user_messages(read);
CREATE INDEX IF NOT EXISTS idx_user_messages_created_at ON user_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_messages_status ON user_messages(status);

-- Failed bids tracking table
CREATE TABLE IF NOT EXISTS failed_bids (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auction_id UUID REFERENCES auctions(id) ON DELETE SET NULL,
    bidder_id UUID REFERENCES users(id) ON DELETE SET NULL,
    amount DECIMAL(10,2),
    error_message TEXT NOT NULL,
    error_type VARCHAR(255) NOT NULL,
    server_id INTEGER,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    logical_timestamp INTEGER
);

CREATE INDEX IF NOT EXISTS idx_failed_bids_auction_id ON failed_bids(auction_id);
CREATE INDEX IF NOT EXISTS idx_failed_bids_bidder_id ON failed_bids(bidder_id);
CREATE INDEX IF NOT EXISTS idx_failed_bids_timestamp ON failed_bids(timestamp DESC);

-- Bid alerts table
CREATE TABLE IF NOT EXISTS bid_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auction_id UUID REFERENCES auctions(id) ON DELETE CASCADE,
    bidder_id UUID REFERENCES users(id) ON DELETE CASCADE,
    alert_type VARCHAR(255) NOT NULL,
    severity VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    acknowledged_at TIMESTAMP,
    acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_bid_alerts_auction_id ON bid_alerts(auction_id);
CREATE INDEX IF NOT EXISTS idx_bid_alerts_bidder_id ON bid_alerts(bidder_id);
CREATE INDEX IF NOT EXISTS idx_bid_alerts_acknowledged ON bid_alerts(acknowledged);
CREATE INDEX IF NOT EXISTS idx_bid_alerts_detected_at ON bid_alerts(detected_at DESC);

-- Auction reports table
CREATE TABLE IF NOT EXISTS auction_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auction_id UUID NOT NULL REFERENCES auctions(id) ON DELETE CASCADE,
    reported_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    evidence_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    admin_notes TEXT,
    reviewed_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    reviewed_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auction_reports_auction_id ON auction_reports(auction_id);
CREATE INDEX IF NOT EXISTS idx_auction_reports_reported_by ON auction_reports(reported_by_user_id);
CREATE INDEX IF NOT EXISTS idx_auction_reports_status ON auction_reports(status);
CREATE INDEX IF NOT EXISTS idx_auction_reports_created_at ON auction_reports(created_at DESC);

-- Server health metrics table
CREATE TABLE IF NOT EXISTS server_health_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    server_id INTEGER NOT NULL,
    cpu_usage DECIMAL(5,2),
    memory_usage DECIMAL(5,2),
    network_latency DECIMAL(10,2),
    active_connections INTEGER,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_server_health_metrics_server_id ON server_health_metrics(server_id);
CREATE INDEX IF NOT EXISTS idx_server_health_metrics_timestamp ON server_health_metrics(timestamp DESC);

-- Insert initial server states
INSERT INTO server_state (server_id, is_coordinator, logical_clock) VALUES 
(1, FALSE, 0),
(2, FALSE, 0),
(3, FALSE, 0)
ON CONFLICT (server_id) DO NOTHING;

-- Function to auto-create wallet for new users
CREATE OR REPLACE FUNCTION create_wallet_for_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO wallet (user_id, balance, created_at, updated_at)
    VALUES (NEW.id, 0.00, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-create wallet when user is created
DROP TRIGGER IF EXISTS trigger_create_wallet ON users;
CREATE TRIGGER trigger_create_wallet
    AFTER INSERT ON users
    FOR EACH ROW
    EXECUTE FUNCTION create_wallet_for_user();
