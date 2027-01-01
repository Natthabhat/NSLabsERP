BEGIN;
-- The web role may delete ST log rows. Each deleted row's values are kept in erp_web.edits (column_name 'delete').
GRANT DELETE ON public.st_sales_log TO nslabs_erp_web;
-- 'deleted': an order unit whose ST log row was deleted in the ERP; the daily refresh never adds it again.
ALTER TABLE erp_web.st_log_auto DROP CONSTRAINT IF EXISTS st_log_auto_price_basis_check;
ALTER TABLE erp_web.st_log_auto ADD CONSTRAINT st_log_auto_price_basis_check CHECK(price_basis IN ('after_fees','buyer_payment','manual','deleted'));
COMMIT;
