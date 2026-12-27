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
