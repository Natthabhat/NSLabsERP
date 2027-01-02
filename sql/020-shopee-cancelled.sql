BEGIN;
-- Set when Shopee reports a saved order as cancelled; `status` keeps the last stage before the cancellation.
ALTER TABLE erp_web.shopee_orders ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;
COMMIT;
