-- ============================================================================
-- Migration: 20261129000004_email_drafts_and_tracking.sql
-- Description: Email drafts, version history, and manual email activity events
-- ============================================================================

-- 1. EMAIL DRAFTS TABLE
CREATE TABLE IF NOT EXISTS email_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID,
    deal_id UUID,
    interaction_id UUID,
    created_by UUID NOT NULL REFERENCES profiles(id),
    owner_user_id UUID NOT NULL REFERENCES profiles(id),
    recipient_email TEXT NOT NULL CHECK (char_length(trim(recipient_email)) >= 3),
    recipient_name TEXT,
    subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 1),
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'manually_sent', 'reply_recorded', 'archived')),
    manually_sent_at TIMESTAMPTZ,
    reply_recorded_at TIMESTAMPTZ,
    reply_notes TEXT,
    version INT NOT NULL DEFAULT 1,
    ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
    anti_hallucination_placeholders JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_email_drafts_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_email_drafts_interaction_tenant FOREIGN KEY (organization_id, interaction_id)
        REFERENCES interactions (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_email_drafts_org_status ON email_drafts (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_email_drafts_org_owner ON email_drafts (organization_id, owner_user_id, status);
CREATE INDEX IF NOT EXISTS idx_email_drafts_contact ON email_drafts (organization_id, contact_id);

-- 2. EMAIL DRAFT VERSIONS (Preserves human edits and AI regenerations)
CREATE TABLE IF NOT EXISTS email_draft_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email_draft_id UUID NOT NULL,
    version_number INT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_draft_versions_draft FOREIGN KEY (organization_id, email_draft_id)
        REFERENCES email_drafts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_email_draft_versions_draft ON email_draft_versions (organization_id, email_draft_id, version_number DESC);

-- 3. EMAIL ACTIVITY EVENTS (Explicit manual tracking only; never implies provider-confirmed delivery/opens)
CREATE TABLE IF NOT EXISTS email_activity_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email_draft_id UUID NOT NULL,
    event_type TEXT NOT NULL CHECK (event_type IN ('created', 'edited', 'regenerated', 'manually_marked_sent', 'manually_recorded_reply', 'archived')),
    actor_id UUID NOT NULL REFERENCES profiles(id),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_email_events_draft FOREIGN KEY (organization_id, email_draft_id)
        REFERENCES email_drafts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_email_activity_events_draft ON email_activity_events (organization_id, email_draft_id, created_at DESC);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE email_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_draft_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_activity_events ENABLE ROW LEVEL SECURITY;

-- email_drafts
CREATE POLICY "Members view email drafts in own org"
    ON email_drafts FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert email drafts in own org"
    ON email_drafts FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Owner or Manager/Admin update email drafts"
    ON email_drafts FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );

CREATE POLICY "Owner or Manager/Admin delete email drafts"
    ON email_drafts FOR DELETE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );

-- email_draft_versions
CREATE POLICY "Members view email draft versions in own org"
    ON email_draft_versions FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert email draft versions in own org"
    ON email_draft_versions FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

-- email_activity_events
CREATE POLICY "Members view email activity events in own org"
    ON email_activity_events FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert email activity events in own org"
    ON email_activity_events FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));
