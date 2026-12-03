-- ============================================================================
-- Migration: 20261203000013_m5_payment_visibility.sql
-- Description: Milestone M5 — Finance-Controlled Payment Visibility Ledger
--              (Multi-Currency Isolated Schedules, Dual Customer-Reported vs
--              Finance-Confirmed States, and Append-Only Audit Events)
-- ============================================================================

-- ============================================================================
-- 1. ORDER PAYMENT SCHEDULES & INSTALMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.order_payment_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    total_scheduled_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_scheduled_amount >= 0),
    last_reconciliation_date DATE,
    reconciliation_notes TEXT,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, order_id),
    CONSTRAINT fk_payment_schedules_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.payment_instalments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    schedule_id UUID NOT NULL,
    order_id UUID NOT NULL,
    instalment_label TEXT NOT NULL CHECK (char_length(trim(instalment_label)) >= 1),
    trigger_type TEXT NOT NULL DEFAULT 'custom_date'
        CHECK (trigger_type IN (
            'order_confirmation',
            'before_production',
            'before_dispatch',
            'against_bl',
            'delivery',
            'custom_date'
        )),
    due_date DATE,
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    expected_amount NUMERIC(14, 2) NOT NULL CHECK (expected_amount > 0),
    customer_reported_amount NUMERIC(14, 2) CHECK (customer_reported_amount IS NULL OR customer_reported_amount >= 0),
    customer_reported_at TIMESTAMPTZ,
    customer_reported_by UUID REFERENCES public.profiles(id),
    customer_reference TEXT,
    finance_confirmed_amount NUMERIC(14, 2) CHECK (finance_confirmed_amount IS NULL OR finance_confirmed_amount >= 0),
    finance_confirmed_at TIMESTAMPTZ,
    finance_confirmed_by UUID REFERENCES public.profiles(id),
    finance_confirmation_reference TEXT,
    status TEXT NOT NULL DEFAULT 'scheduled'
        CHECK (status IN (
            'scheduled',
            'customer_reported',
            'partially_paid',
            'verified_paid',
            'disputed',
            'cancelled'
        )),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_instalments_schedule FOREIGN KEY (organization_id, schedule_id)
        REFERENCES public.order_payment_schedules (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_instalments_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_payment_instalments_order
    ON public.payment_instalments (organization_id, order_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_payment_instalments_status_due
    ON public.payment_instalments (organization_id, status, due_date);

-- ============================================================================
-- 2. APPEND-ONLY PAYMENT EVENTS & CORRECTION AUDIT LOG
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payment_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    instalment_id UUID NOT NULL,
    order_id UUID NOT NULL,
    event_type TEXT NOT NULL
        CHECK (event_type IN (
            'created',
            'customer_reported_sent',
            'finance_confirmed_received',
            'adjustment_correction',
            'disputed',
            'reconciliation_logged'
        )),
    amount NUMERIC(14, 2),
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    reference_code TEXT,
    note TEXT,
    actor_user_id UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_payment_events_instalment FOREIGN KEY (organization_id, instalment_id)
        REFERENCES public.payment_instalments (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_payment_events_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_payment_events_instalment
    ON public.payment_events (organization_id, instalment_id, created_at DESC);

-- ============================================================================
-- 3. ROW-LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE public.order_payment_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_instalments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org payment schedules" ON public.order_payment_schedules;
CREATE POLICY "Members view org payment schedules"
    ON public.order_payment_schedules FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org payment schedules" ON public.order_payment_schedules;
CREATE POLICY "Members manage org payment schedules"
    ON public.order_payment_schedules FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members view org payment instalments" ON public.payment_instalments;
CREATE POLICY "Members view org payment instalments"
    ON public.payment_instalments FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org payment instalments" ON public.payment_instalments;
CREATE POLICY "Members manage org payment instalments"
    ON public.payment_instalments FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Append-only Payment Audit Events (SELECT + INSERT only; never UPDATE/DELETE)
DROP POLICY IF EXISTS "Members view org payment events" ON public.payment_events;
CREATE POLICY "Members view org payment events"
    ON public.payment_events FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org payment events" ON public.payment_events;
CREATE POLICY "Members insert org payment events"
    ON public.payment_events FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND actor_user_id = auth.uid());

-- ============================================================================
-- 4. UPDATED_AT TRIGGERS & GRANTS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_order_payment_schedules_updated_at ON public.order_payment_schedules;
CREATE TRIGGER update_order_payment_schedules_updated_at
    BEFORE UPDATE ON public.order_payment_schedules
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_payment_instalments_updated_at ON public.payment_instalments;
CREATE TRIGGER update_payment_instalments_updated_at
    BEFORE UPDATE ON public.payment_instalments
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_payment_schedules TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_instalments TO authenticated;
GRANT SELECT, INSERT ON public.payment_events TO authenticated;

GRANT ALL ON public.order_payment_schedules, public.payment_instalments,
    public.payment_events TO service_role;
