-- ============================================================================
-- Migration: 20261129000005_deals_and_pipeline.sql
-- Description: Deal Management, Deal Contacts, and Append-Only Stage History
-- Stages (7 Approved): new_contact, qualified, quotation_requested, quotation_sent, negotiation, won, lost
-- ============================================================================

-- 1. DEALS TABLE
CREATE TABLE IF NOT EXISTS deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    external_company_id UUID,
    owner_user_id UUID NOT NULL REFERENCES profiles(id),
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
    stage TEXT NOT NULL CHECK (stage IN (
        'new_contact',
        'qualified',
        'quotation_requested',
        'quotation_sent',
        'negotiation',
        'won',
        'lost'
    )),
    expected_value NUMERIC(14,2),
    currency_code VARCHAR(3) DEFAULT 'USD',
    expected_close_date DATE,
    description TEXT,
    lost_reason TEXT,
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    UNIQUE (organization_id, id),
    CONSTRAINT fk_deals_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_deals_org_stage ON deals (organization_id, stage, expected_close_date);
CREATE INDEX IF NOT EXISTS idx_deals_org_owner ON deals (organization_id, owner_user_id);
CREATE INDEX IF NOT EXISTS idx_deals_company ON deals (organization_id, external_company_id);

-- 2. DEAL CONTACTS (Junction table supporting multiple contacts per deal)
CREATE TABLE IF NOT EXISTS deal_contacts (
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    relationship_label TEXT DEFAULT 'primary_contact',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (deal_id, contact_id),
    CONSTRAINT fk_deal_contacts_deal_tenant FOREIGN KEY (organization_id, deal_id)
        REFERENCES deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_deal_contacts_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_deal_contacts_contact ON deal_contacts (organization_id, contact_id);

-- 3. DEAL STAGE HISTORY (Append-Only Audit Log)
CREATE TABLE IF NOT EXISTS deal_stage_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    previous_stage TEXT,
    new_stage TEXT NOT NULL,
    changed_by UUID NOT NULL REFERENCES profiles(id),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_deal_stage_history_deal_tenant FOREIGN KEY (organization_id, deal_id)
        REFERENCES deals (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_deal_stage_history_deal ON deal_stage_history (organization_id, deal_id, created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE deal_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE deal_stage_history ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS: deals
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view deals in own org"
    ON deals FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert deals in own org"
    ON deals FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Owner or Manager/Admin update deals"
    ON deals FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );

CREATE POLICY "Owner or Manager/Admin delete deals"
    ON deals FOR DELETE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );

-- ----------------------------------------------------------------------------
-- RLS: deal_contacts
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view deal_contacts in own org"
    ON deal_contacts FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert deal_contacts in own org"
    ON deal_contacts FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members delete deal_contacts in own org"
    ON deal_contacts FOR DELETE
    USING (organization_id IN (SELECT get_user_org_ids()));

-- ----------------------------------------------------------------------------
-- RLS: deal_stage_history (Strictly Append-Only)
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view deal_stage_history in own org"
    ON deal_stage_history FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert deal_stage_history in own org"
    ON deal_stage_history FOR INSERT
    WITH CHECK (
        organization_id IN (SELECT get_user_org_ids()) AND
        changed_by = auth.uid()
    );

-- Notice: NO UPDATE or DELETE policies are declared for deal_stage_history.
-- In PostgreSQL, default denies any mutation to audit rows.
