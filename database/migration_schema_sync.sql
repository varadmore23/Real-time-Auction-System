-- Migration: bring databases created from the old init.sql in line with the application.
--
-- The previous init.sql declared failed_bids, bid_alerts, auction_reports and
-- server_health_metrics with columns the application never used, so every write to
-- them failed. Safe to run more than once.
BEGIN;

ALTER TABLE failed_bids ADD COLUMN IF NOT EXISTS timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL;

ALTER TABLE bid_alerts ADD COLUMN IF NOT EXISTS detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL;
ALTER TABLE bid_alerts ADD COLUMN IF NOT EXISTS acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE server_health_metrics ADD COLUMN IF NOT EXISTS network_latency DECIMAL(10,2);

-- auction_reports: only rebuilt when it still has the old shape. The application could
-- never insert into that shape, so there is nothing to carry over; the old table is
-- renamed rather than dropped in case rows were added by hand.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = current_schema()
                 AND table_name = 'auction_reports' AND column_name = 'reporter_id') THEN
        ALTER TABLE auction_reports RENAME TO auction_reports_legacy;
        ALTER INDEX IF EXISTS idx_auction_reports_auction_id RENAME TO idx_auction_reports_legacy_auction_id;
        ALTER INDEX IF EXISTS idx_auction_reports_status RENAME TO idx_auction_reports_legacy_status;
        ALTER INDEX IF EXISTS idx_auction_reports_created_at RENAME TO idx_auction_reports_legacy_created_at;
    END IF;
END $$;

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

-- People who never submitted documents used to be shown as "pending verification".
ALTER TABLE users ALTER COLUMN verification_status DROP DEFAULT;
UPDATE users SET verification_status = NULL
WHERE verification_status = 'pending' AND id_front_url IS NULL AND selfie_with_id_url IS NULL;

CREATE INDEX IF NOT EXISTS idx_auctions_status_end_time ON auctions(status, end_time);
CREATE INDEX IF NOT EXISTS idx_bids_auction_amount ON bids(auction_id, amount DESC);
CREATE INDEX IF NOT EXISTS idx_bids_bidder_id ON bids(bidder_id);

COMMIT;
