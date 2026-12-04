-- ============================================================================
-- Migration: 20261204000016_b2_outreach_and_discovery.sql
-- Description: Track B2-4 — Consent-Gated Outreach Campaigns, Public Unsubscribe
--              Tokens, Verified HS-Code Buyer Discovery & Quota Ledger
-- ============================================================================

-- ============================================================================
-- 1. CONSENT RECORDS & APPEND-ONLY CONSENT AUDIT EVENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('opted_in', 'pending', 'opted_out')),
    consent_source TEXT NOT NULL DEFAULT 'manual_opt_in'
        CHECK (
            consent_source IN (
                'exhibition_card',
                'website_form',
                'existing_customer_relationship',
                'manual_opt_in',
                'double_opt_in',
                'imported_verified',
                'buyer_unsubscribed'
            )
        ),
    evidence_notes TEXT,
    unsubscribe_token_hash TEXT NOT NULL UNIQUE,
    encrypted_unsubscribe_token TEXT,
    consented_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    revoked_reason TEXT,
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, contact_id),
    CONSTRAINT fk_consent_records_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_consent_records_org_status
    ON public.consent_records (organization_id, status);

CREATE TABLE IF NOT EXISTS public.consent_audit_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    consent_record_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    event_type TEXT NOT NULL
        CHECK (event_type IN ('granted', 'updated', 'revoked_via_link', 'revoked_by_staff')),
    previous_status TEXT,
    new_status TEXT NOT NULL,
    source_detail TEXT,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_consent_events_record FOREIGN KEY (organization_id, consent_record_id)
        REFERENCES public.consent_records (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_consent_audit_contact
    ON public.consent_audit_events (organization_id, contact_id, created_at DESC);

-- ============================================================================
-- 2. CONSENT-GATED OUTREACH CAMPAIGNS, SEQUENCE STEPS & ENROLLMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.outreach_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    objective TEXT,
    target_country_code VARCHAR(2),
    target_hs_code TEXT,
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'active', 'paused', 'completed', 'archived')),
    require_explicit_consent BOOLEAN NOT NULL DEFAULT TRUE CHECK (require_explicit_consent = TRUE),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_outreach_campaigns_org
    ON public.outreach_campaigns (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.outreach_sequence_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    campaign_id UUID NOT NULL,
    step_order INTEGER NOT NULL CHECK (step_order >= 1 AND step_order <= 10),
    delay_days INTEGER NOT NULL DEFAULT 0 CHECK (delay_days >= 0 AND delay_days <= 365),
    channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'whatsapp_draft')),
    subject_template TEXT NOT NULL CHECK (char_length(trim(subject_template)) >= 1),
    body_template TEXT NOT NULL CHECK (char_length(trim(body_template)) >= 1),
    knowledge_item_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (campaign_id, step_order),
    CONSTRAINT fk_outreach_steps_campaign FOREIGN KEY (organization_id, campaign_id)
        REFERENCES public.outreach_campaigns (organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.outreach_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    campaign_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'enrolled'
        CHECK (
            status IN (
                'enrolled',
                'blocked_no_consent',
                'paused_unsubscribed',
                'paused_manual',
                'completed'
            )
        ),
    current_step_order INTEGER NOT NULL DEFAULT 1,
    last_dispatched_at TIMESTAMPTZ,
    blocked_reason TEXT,
    enrolled_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (campaign_id, contact_id),
    CONSTRAINT fk_outreach_enrollments_campaign FOREIGN KEY (organization_id, campaign_id)
        REFERENCES public.outreach_campaigns (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_outreach_enrollments_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_outreach_enrollments_campaign
    ON public.outreach_enrollments (organization_id, campaign_id, status);

-- ============================================================================
-- 3. VERIFIED BUYER DISCOVERY & APPEND-ONLY QUOTA LEDGER
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.discovered_buyers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    provider_name TEXT NOT NULL,
    external_source_id TEXT,
    is_fixture_sample BOOLEAN NOT NULL DEFAULT FALSE,
    hs_code TEXT NOT NULL CHECK (char_length(trim(hs_code)) >= 2),
    product_description TEXT,
    company_name TEXT NOT NULL CHECK (char_length(trim(company_name)) >= 1),
    country_code VARCHAR(2),
    city TEXT,
    website TEXT,
    contact_name TEXT,
    contact_email TEXT,
    contact_phone TEXT,
    verification_source TEXT NOT NULL,
    shipment_count_12m INTEGER,
    import_status TEXT NOT NULL DEFAULT 'new'
        CHECK (import_status IN ('new', 'duplicate_review_required', 'imported', 'skipped')),
    imported_company_id UUID,
    imported_contact_id UUID,
    raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    discovered_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_discovered_buyers_company FOREIGN KEY (organization_id, imported_company_id)
        REFERENCES public.external_companies (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_discovered_buyers_contact FOREIGN KEY (organization_id, imported_contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_discovered_buyers_org
    ON public.discovered_buyers (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.discovery_quota_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    provider_name TEXT NOT NULL,
    hs_code TEXT NOT NULL,
    target_country_code VARCHAR(2),
    units_consumed INTEGER NOT NULL DEFAULT 1 CHECK (units_consumed >= 0),
    results_returned INTEGER NOT NULL DEFAULT 0 CHECK (results_returned >= 0),
    is_sandbox BOOLEAN NOT NULL DEFAULT FALSE,
    executed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_discovery_quota_org
    ON public.discovery_quota_ledger (organization_id, created_at DESC);

-- ============================================================================
-- 4. ROW-LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_sequence_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovered_buyers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovery_quota_ledger ENABLE ROW LEVEL SECURITY;

-- Consent records
DROP POLICY IF EXISTS "Members view org consent records" ON public.consent_records;
CREATE POLICY "Members view org consent records"
    ON public.consent_records FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org consent records" ON public.consent_records;
CREATE POLICY "Members manage org consent records"
    ON public.consent_records FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Consent audit events (append-only)
DROP POLICY IF EXISTS "Members view consent audit events" ON public.consent_audit_events;
CREATE POLICY "Members view consent audit events"
    ON public.consent_audit_events FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members append consent audit events" ON public.consent_audit_events;
CREATE POLICY "Members append consent audit events"
    ON public.consent_audit_events FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Outreach campaigns
DROP POLICY IF EXISTS "Members view org campaigns" ON public.outreach_campaigns;
CREATE POLICY "Members view org campaigns"
    ON public.outreach_campaigns FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org campaigns" ON public.outreach_campaigns;
CREATE POLICY "Members create org campaigns"
    ON public.outreach_campaigns FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners or managers update campaigns" ON public.outreach_campaigns;
CREATE POLICY "Owners or managers update campaigns"
    ON public.outreach_campaigns FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_id = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

-- Sequence steps
DROP POLICY IF EXISTS "Members view org campaign steps" ON public.outreach_sequence_steps;
CREATE POLICY "Members view org campaign steps"
    ON public.outreach_sequence_steps FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org campaign steps" ON public.outreach_sequence_steps;
CREATE POLICY "Members manage org campaign steps"
    ON public.outreach_sequence_steps FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Outreach enrollments
DROP POLICY IF EXISTS "Members view org campaign enrollments" ON public.outreach_enrollments;
CREATE POLICY "Members view org campaign enrollments"
    ON public.outreach_enrollments FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org campaign enrollments" ON public.outreach_enrollments;
CREATE POLICY "Members manage org campaign enrollments"
    ON public.outreach_enrollments FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Discovered buyers
DROP POLICY IF EXISTS "Members view org discovered buyers" ON public.discovered_buyers;
CREATE POLICY "Members view org discovered buyers"
    ON public.discovered_buyers FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org discovered buyers" ON public.discovered_buyers;
CREATE POLICY "Members manage org discovered buyers"
    ON public.discovered_buyers FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Discovery quota ledger (append-only)
DROP POLICY IF EXISTS "Members view org discovery quota" ON public.discovery_quota_ledger;
CREATE POLICY "Members view org discovery quota"
    ON public.discovery_quota_ledger FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members log org discovery quota" ON public.discovery_quota_ledger;
CREATE POLICY "Members log org discovery quota"
    ON public.discovery_quota_ledger FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND executed_by = auth.uid());

-- ============================================================================
-- 5. TRIGGERS & GRANTS
-- ============================================================================

DROP TRIGGER IF EXISTS update_consent_records_updated_at ON public.consent_records;
CREATE TRIGGER update_consent_records_updated_at
    BEFORE UPDATE ON public.consent_records
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_outreach_campaigns_updated_at ON public.outreach_campaigns;
CREATE TRIGGER update_outreach_campaigns_updated_at
    BEFORE UPDATE ON public.outreach_campaigns
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_outreach_steps_updated_at ON public.outreach_sequence_steps;
CREATE TRIGGER update_outreach_steps_updated_at
    BEFORE UPDATE ON public.outreach_sequence_steps
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_outreach_enrollments_updated_at ON public.outreach_enrollments;
CREATE TRIGGER update_outreach_enrollments_updated_at
    BEFORE UPDATE ON public.outreach_enrollments
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_discovered_buyers_updated_at ON public.discovered_buyers;
CREATE TRIGGER update_discovered_buyers_updated_at
    BEFORE UPDATE ON public.discovered_buyers
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consent_records TO authenticated;
GRANT SELECT, INSERT ON public.consent_audit_events TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.outreach_campaigns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.outreach_sequence_steps TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.outreach_enrollments TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.discovered_buyers TO authenticated;
GRANT SELECT, INSERT ON public.discovery_quota_ledger TO authenticated;

GRANT ALL ON public.consent_records TO service_role;
GRANT ALL ON public.consent_audit_events TO service_role;
GRANT ALL ON public.outreach_campaigns TO service_role;
GRANT ALL ON public.outreach_sequence_steps TO service_role;
GRANT ALL ON public.outreach_enrollments TO service_role;
GRANT ALL ON public.discovered_buyers TO service_role;
GRANT ALL ON public.discovery_quota_ledger TO service_role;
