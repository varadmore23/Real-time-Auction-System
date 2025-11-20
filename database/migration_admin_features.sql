-- Migration script to add new features to admin dashboard
-- Run this script to update existing database

-- Add user status and suspension fields
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'ACTIVE',
ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMP,
ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
ADD COLUMN IF NOT EXISTS banned_at TIMESTAMP;

-- Create failed bids tracking table
CREATE TABLE IF NOT EXISTS failed_bids (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auction_id UUID REFERENCES auctions(id),
    bidder_id UUID REFERENCES users(id),
    amount DECIMAL(10,2),
    error_message TEXT NOT NULL,
    error_type VARCHAR(50) NOT NULL,
    server_id INTEGER,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    logical_timestamp INTEGER
);

-- Create bid alerts table for suspicious activity tracking
CREATE TABLE IF NOT EXISTS bid_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auction_id UUID REFERENCES auctions(id),
    bidder_id UUID REFERENCES users(id),
    alert_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL, -- LOW, MEDIUM, HIGH
    message TEXT NOT NULL,
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_at TIMESTAMP,
    acknowledged_by UUID REFERENCES users(id)
);

-- Create server health metrics table
CREATE TABLE IF NOT EXISTS server_health_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    server_id INTEGER NOT NULL,
    cpu_usage DECIMAL(5,2),
    memory_usage DECIMAL(5,2),
    network_latency DECIMAL(10,2),
    active_connections INTEGER,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_suspended_until ON users(suspended_until);
CREATE INDEX IF NOT EXISTS idx_failed_bids_auction_id ON failed_bids(auction_id);
CREATE INDEX IF NOT EXISTS idx_failed_bids_bidder_id ON failed_bids(bidder_id);
CREATE INDEX IF NOT EXISTS idx_failed_bids_timestamp ON failed_bids(timestamp);
CREATE INDEX IF NOT EXISTS idx_bid_alerts_severity ON bid_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_bid_alerts_acknowledged ON bid_alerts(acknowledged);
CREATE INDEX IF NOT EXISTS idx_bid_alerts_detected_at ON bid_alerts(detected_at);
CREATE INDEX IF NOT EXISTS idx_server_health_server_id ON server_health_metrics(server_id);
CREATE INDEX IF NOT EXISTS idx_server_health_timestamp ON server_health_metrics(timestamp);

-- Add auction lock mechanism field
ALTER TABLE auctions
ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_auctions_locked_until ON auctions(locked_until);
CREATE INDEX IF NOT EXISTS idx_auctions_status ON auctions(status);

