-- Migration to add LISTING_FEE_CREDIT to transaction_type enum
-- This must be run before restarting the backend

-- Add the new enum value
DO $$
BEGIN
    -- Add the new value if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum 
        WHERE enumlabel = 'LISTING_FEE_CREDIT' 
        AND enumtypid = 'transaction_type'::regtype
    ) THEN
        ALTER TYPE transaction_type ADD VALUE 'LISTING_FEE_CREDIT';
    END IF;
END
$$;

-- Update existing records in a separate transaction
UPDATE wallet_transactions 
SET transaction_type = 'LISTING_FEE_CREDIT' 
WHERE transaction_type = 'CREDIT_LISTING_FEE';
