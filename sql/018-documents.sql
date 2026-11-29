BEGIN;
-- Quotations and receipts generated in Tools: the exact PDF that was downloaded and the form input, so past
-- documents can be downloaded again or reopened. One saved document per type and number (re-downloading the
-- same number replaces it).
CREATE TABLE IF NOT EXISTS erp_web.documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 doc_type text NOT NULL CHECK(doc_type IN ('quotation','receipt')),
 number text NOT NULL,
 doc_date date NOT NULL,
 customer_name text NOT NULL,
 total_cents bigint NOT NULL,
 input jsonb NOT NULL,
 pdf bytea NOT NULL CHECK(octet_length(pdf) <= 10485760),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(doc_type,number)
);
CREATE INDEX IF NOT EXISTS documents_date_idx ON erp_web.documents(doc_date DESC);
GRANT SELECT,INSERT,UPDATE ON erp_web.documents TO nslabs_erp_web;
COMMIT;
