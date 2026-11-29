-- ============================================================================
-- Migration: 20261129000003_entities_and_proposals.sql
-- Description: Core CRM Entities (Companies, Contacts, Interactions, Requirements, Tasks),
--              Attachments, and AI Proposals with Option B Row-Level Security.
-- ============================================================================

-- 1. EXTERNAL COMPANIES
CREATE TABLE IF NOT EXISTS external_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
    website TEXT,
    country_code VARCHAR(2),
    city TEXT,
    industry TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_external_companies_org_name ON external_companies (organization_id, lower(name)) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_external_companies_org_country ON external_companies (organization_id, country_code) WHERE archived_at IS NULL;

-- 2. CONTACTS (Option B Access Model)
CREATE TABLE IF NOT EXISTS contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    external_company_id UUID,
    assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
    job_title TEXT,
    email TEXT,
    phone TEXT,
    website TEXT,
    country_code VARCHAR(2),
    city TEXT,
    lead_source TEXT NOT NULL CHECK (lead_source IN ('exhibition', 'referral', 'outbound', 'website', 'direct_meeting', 'other')),
    lead_source_detail TEXT,
    exhibition_name TEXT,
    exhibition_date DATE,
    exhibition_location TEXT,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualifying', 'active', 'inactive', 'archived')),
    notes TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    UNIQUE (organization_id, id),
    CONSTRAINT fk_contacts_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_contacts_org_assigned ON contacts (organization_id, assigned_to) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contacts_org_email ON contacts (organization_id, lower(email)) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contacts_org_phone ON contacts (organization_id, phone) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contacts_org_name ON contacts (organization_id, lower(full_name)) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contacts_org_created ON contacts (organization_id, created_at DESC) WHERE archived_at IS NULL;

-- 3. INTERACTIONS
CREATE TABLE IF NOT EXISTS interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL,
    external_company_id UUID,
    type TEXT NOT NULL CHECK (type IN ('exhibition_meeting', 'direct_meeting', 'phone_call', 'email', 'whatsapp', 'other')),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    location TEXT,
    exhibition_name TEXT,
    original_notes TEXT NOT NULL,
    ai_summary TEXT,
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_interactions_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_interactions_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_interactions_contact ON interactions (organization_id, contact_id, occurred_at DESC);

-- 4. BUYER REQUIREMENTS
CREATE TABLE IF NOT EXISTS buyer_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    interaction_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    product_name TEXT NOT NULL,
    specifications TEXT,
    packaging TEXT,
    quantity_value NUMERIC(14,2),
    quantity_unit TEXT,
    frequency TEXT,
    private_label BOOLEAN DEFAULT FALSE,
    target_price_value NUMERIC(14,2),
    target_price_currency VARCHAR(3),
    commercial_request TEXT,
    missing_information TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_buyer_req_interaction_tenant FOREIGN KEY (organization_id, interaction_id)
        REFERENCES interactions (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_buyer_req_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_buyer_req_contact ON buyer_requirements (organization_id, contact_id);

-- 5. TASKS
CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID,
    external_company_id UUID,
    deal_id UUID,
    assigned_to UUID NOT NULL REFERENCES profiles(id),
    created_by UUID NOT NULL REFERENCES profiles(id),
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
    description TEXT,
    due_at TIMESTAMPTZ,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    completed_at TIMESTAMPTZ,
    completed_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_tasks_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_org_assigned_due ON tasks (organization_id, assigned_to, due_at, status);

-- 6. ATTACHMENTS
CREATE TABLE IF NOT EXISTS attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    interaction_id UUID,
    contact_id UUID,
    storage_bucket TEXT NOT NULL DEFAULT 'business-cards',
    storage_path TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760), -- max 10MB
    uploaded_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_attachments_interaction_tenant FOREIGN KEY (organization_id, interaction_id)
        REFERENCES interactions (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_attachments_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_attachments_org ON attachments (organization_id, created_at DESC);

-- 7. AI PROPOSALS
CREATE TABLE IF NOT EXISTS ai_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES profiles(id),
    interaction_id UUID,
    attachment_id UUID,
    proposal_type TEXT NOT NULL CHECK (proposal_type IN ('business_card_extract', 'meeting_organize', 'capture_lead', 'email_draft', 'relationship_summary')),
    status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('draft', 'pending_review', 'approved', 'rejected', 'failed', 'expired')),
    proposed_output JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_input JSONB NOT NULL DEFAULT '{}'::jsonb,
    model_identifier TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    error_message TEXT,
    approved_by UUID REFERENCES profiles(id),
    approved_at TIMESTAMPTZ,
    rejected_by UUID REFERENCES profiles(id),
    rejected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_ai_proposals_attachment_tenant FOREIGN KEY (organization_id, attachment_id)
        REFERENCES attachments (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_proposals_org_status ON ai_proposals (organization_id, created_by, status);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE external_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE buyer_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_proposals ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS: external_companies
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view external companies in own org"
    ON external_companies FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members create external companies in own org"
    ON external_companies FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members update external companies in own org"
    ON external_companies FOR UPDATE
    USING (organization_id IN (SELECT get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

-- ----------------------------------------------------------------------------
-- RLS: contacts (Option B Enforcement)
-- ----------------------------------------------------------------------------
-- Any active member can READ all contacts in their organization
CREATE POLICY "Option B: Members read all contacts in own org"
    ON contacts FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

-- Employees can INSERT contacts assigned to self; Managers/Admins can assign any
CREATE POLICY "Option B: Insert contacts policy"
    ON contacts FOR INSERT
    WITH CHECK (
        organization_id IN (SELECT get_user_org_ids()) AND (
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin') OR
            assigned_to = auth.uid() OR
            assigned_to IS NULL
        )
    );

-- Employees can UPDATE ONLY contacts assigned to them; Managers/Admins can update all
CREATE POLICY "Option B: Update contacts policy"
    ON contacts FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin') OR
            assigned_to = auth.uid()
        )
    )
    WITH CHECK (
        organization_id IN (SELECT get_user_org_ids())
    );

-- Only Managers and Admins can delete / archive contacts
CREATE POLICY "Option B: Managers/Admins delete contacts"
    ON contacts FOR DELETE
    USING (
        has_org_role(organization_id, 'manager') OR
        has_org_role(organization_id, 'admin')
    );

-- ----------------------------------------------------------------------------
-- RLS: interactions
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view interactions in own org"
    ON interactions FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert interactions in own org"
    ON interactions FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Creator or Manager/Admin update interactions"
    ON interactions FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );

-- ----------------------------------------------------------------------------
-- RLS: buyer_requirements
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view buyer requirements in own org"
    ON buyer_requirements FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert buyer requirements in own org"
    ON buyer_requirements FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members update buyer requirements in own org"
    ON buyer_requirements FOR UPDATE
    USING (organization_id IN (SELECT get_user_org_ids()));

-- ----------------------------------------------------------------------------
-- RLS: tasks
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view tasks in own org"
    ON tasks FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert tasks in own org"
    ON tasks FOR INSERT
    WITH CHECK (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Assignee or Manager/Admin update tasks"
    ON tasks FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            assigned_to = auth.uid() OR
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );

-- ----------------------------------------------------------------------------
-- RLS: attachments
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view attachments in own org"
    ON attachments FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert attachments in own org"
    ON attachments FOR INSERT
    WITH CHECK (
        organization_id IN (SELECT get_user_org_ids()) AND
        uploaded_by = auth.uid()
    );

-- ----------------------------------------------------------------------------
-- RLS: ai_proposals
-- ----------------------------------------------------------------------------
CREATE POLICY "Members view AI proposals in own org"
    ON ai_proposals FOR SELECT
    USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY "Members insert AI proposals in own org"
    ON ai_proposals FOR INSERT
    WITH CHECK (
        organization_id IN (SELECT get_user_org_ids()) AND
        created_by = auth.uid()
    );

CREATE POLICY "Creator or Manager/Admin update AI proposals"
    ON ai_proposals FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) AND (
            created_by = auth.uid() OR
            has_org_role(organization_id, 'manager') OR
            has_org_role(organization_id, 'admin')
        )
    );
