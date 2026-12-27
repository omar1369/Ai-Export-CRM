-- Combined idempotent migrations 17 through 21 (Dex AI Regina Roadmap Phases A-D)
-- Run once in Supabase Dashboard -> SQL Editor -> New query -> Run.

-- ============================================================================
-- SOURCE: supabase\migrations\20261227000017_fix_finance_orders_update_rls.sql
-- ============================================================================
-- Migration 17: Allow Finance role to update order payment summary status via RLS
-- Root cause found in Regina Simulation QA (REG-P10-T03):
-- When a Finance Officer confirmed payments totaling 100% of an order,
-- recomputeOrderPaymentSummary() executed UPDATE public.orders SET payment_summary_status = 'paid'
-- under the user-scoped session, which PostgreSQL RLS silently blocked because 'finance' was
-- missing from the UPDATE policy role list.

DROP POLICY IF EXISTS "Owners or managers/admins update orders" ON public.orders;
CREATE POLICY "Owners or managers/admins/finance update orders"
    ON public.orders FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid()
            OR created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager', 'finance'])
        )
    );


-- ============================================================================
-- SOURCE: supabase\migrations\20261227000018_margin_floor_and_settings.sql
-- ============================================================================
-- Migration 18: Organization-level minimum gross margin floor for quotation approvals
-- Nullable by default so existing workspaces are unaffected until an Admin configures a floor.

ALTER TABLE public.organization_settings
    ADD COLUMN IF NOT EXISTS min_gross_margin_pct NUMERIC(5,2)
    CHECK (min_gross_margin_pct IS NULL OR (min_gross_margin_pct >= 0 AND min_gross_margin_pct <= 100));

COMMENT ON COLUMN public.organization_settings.min_gross_margin_pct IS
    'Optional minimum gross margin percentage required for non-Admin quotation approval (e.g., 12.00 for 12%).';


-- ============================================================================
-- SOURCE: supabase\migrations\20261227000019_export_documents_checklist.sql
-- ============================================================================
-- Migration 19: Export Document Checklist & Private Storage Bucket
-- Tracks required shipping/export documents linked to orders & optional shipments,
-- with cross-field validation against order totals and buyer names.

CREATE TABLE IF NOT EXISTS public.order_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    shipment_id UUID,
    document_type TEXT NOT NULL CHECK (document_type IN (
        'production_report',
        'booking_confirmation',
        'packing_list',
        'bill_of_lading',
        'certificate_of_origin',
        'health_certificate',
        'halal_certificate',
        'commercial_invoice',
        'other'
    )),
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
        'missing',
        'draft',
        'issued',
        'verified',
        'sent'
    )),
    document_number TEXT,
    issued_date DATE,
    declared_buyer_name TEXT,
    declared_total_qty NUMERIC(14,2),
    declared_weight_kg NUMERIC(14,2),
    storage_path TEXT,
    original_filename TEXT,
    mime_type TEXT,
    size_bytes INTEGER,
    notes TEXT,
    verified_by UUID REFERENCES public.profiles(id),
    verified_at TIMESTAMPTZ,
    uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_order_documents_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_order_documents_shipment FOREIGN KEY (organization_id, shipment_id)
        REFERENCES public.shipments (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_order_documents_org_order
    ON public.order_documents (organization_id, order_id, created_at DESC);

ALTER TABLE public.order_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org order documents" ON public.order_documents;
CREATE POLICY "Members view org order documents"
    ON public.order_documents FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org order documents" ON public.order_documents;
CREATE POLICY "Members insert org order documents"
    ON public.order_documents FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND uploaded_by = auth.uid());

DROP POLICY IF EXISTS "Members update org order documents" ON public.order_documents;
CREATE POLICY "Members update org order documents"
    ON public.order_documents FOR UPDATE TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Managers/admins delete org order documents" ON public.order_documents;
CREATE POLICY "Managers/admins delete org order documents"
    ON public.order_documents FOR DELETE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (uploaded_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager']))
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_documents TO authenticated;

-- Private storage bucket for export documents (20MB limit, PDF/images only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'export-documents',
    'export-documents',
    FALSE,
    20971520,
    ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Tenant read export documents" ON storage.objects;
CREATE POLICY "Tenant read export documents"
    ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'export-documents'
        AND split_part(name, '/', 1) IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Tenant upload export documents" ON storage.objects;
CREATE POLICY "Tenant upload export documents"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'export-documents'
        AND split_part(name, '/', 1) IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Tenant delete export documents" ON storage.objects;
CREATE POLICY "Tenant delete export documents"
    ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id = 'export-documents'
        AND split_part(name, '/', 1) IN (SELECT public.get_user_org_ids()::text)
    );


-- ============================================================================
-- SOURCE: supabase\migrations\20261227000020_events_and_pilot_scorecard.sql
-- ============================================================================
-- Migration 20: Trade-Fair Event Attribution & Pilot Scorecard Targets
-- Enables per-show ROI tracking (e.g., Gulfood 2027) and Pilot baseline/target comparisons
-- without breaking existing free-text exhibition_name fields.

CREATE TABLE IF NOT EXISTS public.trade_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    location TEXT,
    start_date DATE,
    end_date DATE,
    budget_cost NUMERIC(14,2) CHECK (budget_cost IS NULL OR budget_cost >= 0),
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    notes TEXT,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_trade_events_org
    ON public.trade_events (organization_id, start_date DESC NULLS LAST);

ALTER TABLE public.contacts
    ADD COLUMN IF NOT EXISTS trade_event_id UUID;

ALTER TABLE public.deals
    ADD COLUMN IF NOT EXISTS trade_event_id UUID;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_contacts_trade_event'
    ) THEN
        ALTER TABLE public.contacts
            ADD CONSTRAINT fk_contacts_trade_event
            FOREIGN KEY (organization_id, trade_event_id)
            REFERENCES public.trade_events (organization_id, id)
            ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_deals_trade_event'
    ) THEN
        ALTER TABLE public.deals
            ADD CONSTRAINT fk_deals_trade_event
            FOREIGN KEY (organization_id, trade_event_id)
            REFERENCES public.trade_events (organization_id, id)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.pilot_scorecard_targets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    metric_key TEXT NOT NULL CHECK (metric_key IN (
        'first_reply_hours',
        'quote_turnaround_hours',
        'followups_within_3d_pct',
        'quote_win_rate_pct',
        'weekly_active_reps_pct'
    )),
    baseline_value NUMERIC(14,2),
    target_value NUMERIC(14,2),
    unit TEXT NOT NULL,
    notes TEXT,
    updated_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, metric_key)
);

ALTER TABLE public.trade_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pilot_scorecard_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org trade events" ON public.trade_events;
CREATE POLICY "Members view org trade events"
    ON public.trade_events FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Managers/admins manage trade events" ON public.trade_events;
CREATE POLICY "Managers/admins manage trade events"
    ON public.trade_events FOR ALL TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    )
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    );

DROP POLICY IF EXISTS "Members view org pilot targets" ON public.pilot_scorecard_targets;
CREATE POLICY "Members view org pilot targets"
    ON public.pilot_scorecard_targets FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Admins manage pilot targets" ON public.pilot_scorecard_targets;
CREATE POLICY "Admins manage pilot targets"
    ON public.pilot_scorecard_targets FOR ALL TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    )
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trade_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pilot_scorecard_targets TO authenticated;


-- ============================================================================
-- SOURCE: supabase\migrations\20261227000021_logistics_role_and_reorders.sql
-- ============================================================================
-- Migration 21: Dedicated 'logistics' role & buyer reorder buying-cycle column
-- Allows organizations to separate Logistics Officers (shipments & export docs only;
-- zero internal cost, approval, or payment confirmation access) and configure buyer reorder cycles.

-- 1. Extend memberships.role CHECK constraint to include 'logistics'
DO $$
DECLARE
    cname TEXT;
BEGIN
    SELECT con.conname INTO cname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'memberships'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%role%';

    IF cname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.memberships DROP CONSTRAINT %I', cname);
    END IF;
END $$;

ALTER TABLE public.memberships
    ADD CONSTRAINT memberships_role_check
    CHECK (role IN ('admin', 'manager', 'employee', 'finance', 'logistics'));

-- 2. Extend invitations.role CHECK constraint to include 'logistics'
DO $$
DECLARE
    cname TEXT;
BEGIN
    SELECT con.conname INTO cname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'invitations'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%role%';

    IF cname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.invitations DROP CONSTRAINT %I', cname);
    END IF;
END $$;

ALTER TABLE public.invitations
    ADD CONSTRAINT invitations_role_check
    CHECK (role IN ('admin', 'manager', 'employee', 'finance', 'logistics'));

-- 3. Allow 'logistics' role to update order fulfillment/dispatch fields (alongside admin/manager/finance)
DROP POLICY IF EXISTS "Owners or managers/admins/finance update orders" ON public.orders;
DROP POLICY IF EXISTS "Owners or managers/admins update orders" ON public.orders;
CREATE POLICY "Owners or authorized roles update orders"
    ON public.orders FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid()
            OR created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager', 'finance', 'logistics'])
        )
    );

-- 4. Optional buyer reorder cadence (days) on external_companies (NULL = infer from 2+ orders)
ALTER TABLE public.external_companies
    ADD COLUMN IF NOT EXISTS reorder_cycle_days INTEGER
    CHECK (reorder_cycle_days IS NULL OR (reorder_cycle_days >= 7 AND reorder_cycle_days <= 365));

COMMENT ON COLUMN public.external_companies.reorder_cycle_days IS
    'Optional expected days between repeat orders (e.g., 30 for monthly).';


