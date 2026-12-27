-- Migration 18: Organization-level minimum gross margin floor for quotation approvals
-- Nullable by default so existing workspaces are unaffected until an Admin configures a floor.

ALTER TABLE public.organization_settings
    ADD COLUMN IF NOT EXISTS min_gross_margin_pct NUMERIC(5,2)
    CHECK (min_gross_margin_pct IS NULL OR (min_gross_margin_pct >= 0 AND min_gross_margin_pct <= 100));

COMMENT ON COLUMN public.organization_settings.min_gross_margin_pct IS
    'Optional minimum gross margin percentage required for non-Admin quotation approval (e.g., 12.00 for 12%).';
