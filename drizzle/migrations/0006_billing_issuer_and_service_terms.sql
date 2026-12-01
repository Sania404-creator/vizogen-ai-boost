ALTER TABLE public.crm_proposals
 ADD COLUMN IF NOT EXISTS issuer_name text NOT NULL DEFAULT 'Vizogen' CHECK (issuer_name IN ('Vizogen', 'NG Marketing Solution')),
 ADD COLUMN IF NOT EXISTS billing_terms_type text NOT NULL DEFAULT 'general' CHECK (billing_terms_type IN ('general', 'social_media'));
COMMENT ON COLUMN public.crm_proposals.issuer_name IS 'Bill/proposal issuer, preserved per document for customer pages and signed PDFs.';
COMMENT ON COLUMN public.crm_proposals.billing_terms_type IS 'Identifies the selected editable service terms template; historical documents retain general terms.';