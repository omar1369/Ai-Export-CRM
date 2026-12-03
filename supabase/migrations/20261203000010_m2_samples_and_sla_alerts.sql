-- ============================================================================
-- Migration: 20261203000010_m2_samples_and_sla_alerts.sql
-- Description: Milestone M2 — Sample Dispatch Tracking, Per-Product Buyer
--              Feedback, Courier Adapter Fields, and SLA Follow-Up Queues
-- ============================================================================

-- ============================================================================
-- 1. SAMPLE REQUESTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sample_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    contact_id UUID,
    reference_code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN (
        'requested',
        'preparing',
        'dispatched',
        'received',
        'feedback_pending',
        'completed',
        'cancelled'
    )),
    recipient_name TEXT NOT NULL CHECK (char_length(trim(recipient_name)) >= 1),
    recipient_company TEXT,
    recipient_address TEXT NOT NULL CHECK (char_length(trim(recipient_address)) >= 1),
    recipient_phone TEXT,
    recipient_email TEXT,
    requested_dispatch_date DATE,
    actual_dispatch_date DATE,
    received_date DATE,
    courier_provider TEXT DEFAULT 'manual' CHECK (courier_provider IN ('dhl', 'fedex', 'aramex', 'ups', 'manual', 'other')),
    tracking_number TEXT,
    tracking_url TEXT,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    next_action TEXT,
    next_action_due_at TIMESTAMPTZ,
    notes TEXT,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, reference_code),
    CONSTRAINT fk_sample_requests_deal FOREIGN KEY (organization_id, deal_id)
        REFERENCES public.deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_sample_requests_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_sample_requests_org_status
    ON public.sample_requests (organization_id, status, next_action_due_at);

CREATE INDEX IF NOT EXISTS idx_sample_requests_org_deal
    ON public.sample_requests (organization_id, deal_id);

-- ============================================================================
-- 2. SAMPLE REQUEST LINE ITEMS (MULTI-PRODUCT)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sample_request_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    sample_request_id UUID NOT NULL,
    buyer_brief_item_id UUID,
    sku_code TEXT,
    product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
    pack_size TEXT,
    quantity NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT 'packs',
    batch_lot_number TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_sample_items_request FOREIGN KEY (organization_id, sample_request_id)
        REFERENCES public.sample_requests (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_sample_items_brief_item FOREIGN KEY (organization_id, buyer_brief_item_id)
        REFERENCES public.buyer_brief_items (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_sample_request_items_request
    ON public.sample_request_items (organization_id, sample_request_id, sort_order);

-- ============================================================================
-- 3. PER-PRODUCT BUYER SAMPLE FEEDBACK
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sample_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    sample_request_id UUID NOT NULL,
    sample_request_item_id UUID,
    rating TEXT NOT NULL DEFAULT 'pending' CHECK (rating IN ('approved', 'minor_changes', 'rejected', 'pending')),
    score INT CHECK (score IS NULL OR (score >= 1 AND score <= 5)),
    feedback_notes TEXT NOT NULL CHECK (char_length(trim(feedback_notes)) >= 1),
    requested_changes TEXT,
    recorded_by UUID NOT NULL REFERENCES public.profiles(id),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_sample_feedback_request FOREIGN KEY (organization_id, sample_request_id)
        REFERENCES public.sample_requests (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_sample_feedback_item FOREIGN KEY (organization_id, sample_request_item_id)
        REFERENCES public.sample_request_items (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_sample_feedback_request
    ON public.sample_feedback (organization_id, sample_request_id, recorded_at DESC);

-- ============================================================================
-- 4. ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.sample_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sample_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sample_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org sample requests" ON public.sample_requests;
CREATE POLICY "Members view org sample requests"
    ON public.sample_requests FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org sample requests" ON public.sample_requests;
CREATE POLICY "Members create org sample requests"
    ON public.sample_requests FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND created_by = auth.uid()
    );

DROP POLICY IF EXISTS "Owner or managers/admins update sample requests" ON public.sample_requests;
CREATE POLICY "Owner or managers/admins update sample requests"
    ON public.sample_requests FOR UPDATE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (
            owner_user_id = auth.uid()
            OR created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Managers and admins delete sample requests" ON public.sample_requests;
CREATE POLICY "Managers and admins delete sample requests"
    ON public.sample_requests FOR DELETE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    );

DROP POLICY IF EXISTS "Members view org sample items" ON public.sample_request_items;
CREATE POLICY "Members view org sample items"
    ON public.sample_request_items FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Sample editors manage sample items" ON public.sample_request_items;
CREATE POLICY "Sample editors manage sample items"
    ON public.sample_request_items FOR ALL
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND EXISTS (
            SELECT 1 FROM public.sample_requests sr
            WHERE sr.id = sample_request_id
              AND sr.organization_id = organization_id
              AND (
                  sr.owner_user_id = auth.uid()
                  OR sr.created_by = auth.uid()
                  OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
              )
        )
    )
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND EXISTS (
            SELECT 1 FROM public.sample_requests sr
            WHERE sr.id = sample_request_id
              AND sr.organization_id = organization_id
              AND (
                  sr.owner_user_id = auth.uid()
                  OR sr.created_by = auth.uid()
                  OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
              )
        )
    );

DROP POLICY IF EXISTS "Members view org sample feedback" ON public.sample_feedback;
CREATE POLICY "Members view org sample feedback"
    ON public.sample_feedback FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members record sample feedback in own org" ON public.sample_feedback;
CREATE POLICY "Members record sample feedback in own org"
    ON public.sample_feedback FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND recorded_by = auth.uid()
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sample_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sample_request_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sample_feedback TO authenticated;

GRANT ALL ON public.sample_requests TO service_role;
GRANT ALL ON public.sample_request_items TO service_role;
GRANT ALL ON public.sample_feedback TO service_role;
