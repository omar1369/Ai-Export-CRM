-- ============================================================================
-- Dex AI - Combined Full Database Setup Script (Migrations 01 through 16)
-- ============================================================================
-- ============================================================================
-- Migration: 20261129000001_auth_and_tenancy.sql
-- Description: Core Authentication, Multi-Tenant Model, Invitations & RLS
-- Authors: Senior Product Architect, SaaS Engineer, Security Engineer
-- ============================================================================

-- Enable required cryptographic extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ORGANIZATIONS (Tenant Root Entity)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
    website TEXT,
    country_code VARCHAR(2),
    business_type TEXT,
    logo_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_organizations_slug ON public.organizations (slug);

-- ============================================================================
-- 2. ORGANIZATION SETTINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.organization_settings (
    organization_id UUID PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
    default_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    default_timezone TEXT NOT NULL DEFAULT 'UTC',
    feature_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. PROFILES (Extends auth.users)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
    avatar_path TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    locale TEXT NOT NULL DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. MEMBERSHIPS (Tenant Association & RBAC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'employee')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, user_id),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.memberships (user_id, status);
CREATE INDEX IF NOT EXISTS idx_memberships_org_role ON public.memberships (organization_id, role);

-- ============================================================================
-- 5. INVITATIONS (Cryptographic Onboarding Tokens)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    email TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'employee')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    invited_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_invitations_lookup 
ON public.invitations (organization_id, email, token_hash)
WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_invitations_token_hash 
ON public.invitations (token_hash)
WHERE accepted_at IS NULL AND revoked_at IS NULL;

-- ============================================================================
-- 6. SECURITY DEFINER HELPER FUNCTIONS
-- ============================================================================

-- Function: Returns caller's active organization IDs
CREATE OR REPLACE FUNCTION public.get_user_org_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT organization_id
    FROM public.memberships
    WHERE user_id = auth.uid()
      AND status = 'active';
$$;

-- Function: Checks if caller holds one of the required roles in the organization
CREATE OR REPLACE FUNCTION public.has_org_role(org_id UUID, required_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.memberships
        WHERE user_id = auth.uid()
          AND organization_id = org_id
          AND status = 'active'
          AND role = ANY(required_roles)
    );
$$;

-- Overload supporting single-role checks like has_org_role(organization_id, 'admin')
CREATE OR REPLACE FUNCTION public.has_org_role(org_id UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT public.has_org_role(org_id, ARRAY[required_role]);
$$;

-- Function: Returns caller's active role in an organization (or NULL)
CREATE OR REPLACE FUNCTION public.get_user_role(org_id UUID)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT role
    FROM public.memberships
    WHERE user_id = auth.uid()
      AND organization_id = org_id
      AND status = 'active'
    LIMIT 1;
$$;

-- Function: Checks if caller is an active member in an organization
CREATE OR REPLACE FUNCTION public.is_org_member(org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.memberships
        WHERE user_id = auth.uid()
          AND organization_id = org_id
          AND status = 'active'
    );
$$;

-- ============================================================================
-- 7. AUTOMATIC USER PROFILE TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    user_full_name TEXT;
BEGIN
    user_full_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'name',
        split_part(NEW.email, '@', 1)
    );

    INSERT INTO public.profiles (id, full_name, timezone, locale)
    VALUES (
        NEW.id,
        user_full_name,
        COALESCE(NEW.raw_user_meta_data->>'timezone', 'UTC'),
        COALESCE(NEW.raw_user_meta_data->>'locale', 'en')
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        updated_at = NOW();

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 8. SAFE TRANSACTIONAL ONBOARDING RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_organization_with_admin(
    org_name TEXT,
    org_slug TEXT,
    creator_user_id UUID,
    user_full_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_org_id UUID;
    clean_slug TEXT;
BEGIN
    -- Verify creator exists in auth.users or profiles
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = creator_user_id) THEN
        RAISE EXCEPTION 'User % does not exist in authentication store', creator_user_id;
    END IF;

    -- Ensure profile exists
    INSERT INTO public.profiles (id, full_name)
    VALUES (creator_user_id, COALESCE(user_full_name, 'Workspace Admin'))
    ON CONFLICT (id) DO UPDATE SET
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

    -- Format slug
    clean_slug := lower(trim(regexp_replace(org_slug, '[^a-zA-Z0-9-]', '-', 'g')));

    -- 1. Create Organization
    INSERT INTO public.organizations (name, slug)
    VALUES (trim(org_name), clean_slug)
    RETURNING id INTO new_org_id;

    -- 2. Create Default Organization Settings
    INSERT INTO public.organization_settings (organization_id, default_currency, default_timezone)
    VALUES (new_org_id, 'USD', 'UTC');

    -- 3. Create Admin Membership
    INSERT INTO public.memberships (organization_id, user_id, role, status)
    VALUES (new_org_id, creator_user_id, 'admin', 'active');

    RETURN jsonb_build_object(
        'organization_id', new_org_id,
        'organization_name', org_name,
        'slug', clean_slug,
        'role', 'admin'
    );
END;
$$;

-- ============================================================================
-- 9. ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 9.1 Organizations Policies
-- ----------------------------------------------------------------------------

-- SELECT: Active members can view their own organizations
CREATE POLICY org_select_policy ON public.organizations
FOR SELECT
TO authenticated
USING (id IN (SELECT public.get_user_org_ids()));

-- UPDATE: Only Organization Admins can update organization details
CREATE POLICY org_update_policy ON public.organizations
FOR UPDATE
TO authenticated
USING (public.has_org_role(id, ARRAY['admin']))
WITH CHECK (public.has_org_role(id, ARRAY['admin']));

-- Note: INSERT is handled via security-definer RPC create_organization_with_admin()

-- ----------------------------------------------------------------------------
-- 9.2 Organization Settings Policies
-- ----------------------------------------------------------------------------

-- SELECT: Active members can view settings of their organization
CREATE POLICY org_settings_select_policy ON public.organization_settings
FOR SELECT
TO authenticated
USING (organization_id IN (SELECT public.get_user_org_ids()));

-- UPDATE: Only Admins can modify organization settings
CREATE POLICY org_settings_update_policy ON public.organization_settings
FOR UPDATE
TO authenticated
USING (public.has_org_role(organization_id, ARRAY['admin']))
WITH CHECK (public.has_org_role(organization_id, ARRAY['admin']));

-- ----------------------------------------------------------------------------
-- 9.3 Profiles Policies
-- ----------------------------------------------------------------------------

-- SELECT: A user can view their own profile OR profiles of colleagues in shared active orgs
CREATE POLICY profiles_select_policy ON public.profiles
FOR SELECT
TO authenticated
USING (
    id = auth.uid()
    OR id IN (
        SELECT user_id
        FROM public.memberships
        WHERE organization_id IN (SELECT public.get_user_org_ids())
          AND status = 'active'
    )
);

-- INSERT: User can insert own profile
CREATE POLICY profiles_insert_policy ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- UPDATE: User can update ONLY their own profile
CREATE POLICY profiles_update_policy ON public.profiles
FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- ----------------------------------------------------------------------------
-- 9.4 Memberships Policies
-- ----------------------------------------------------------------------------

-- SELECT: Active members can view team memberships in their organizations
CREATE POLICY memberships_select_policy ON public.memberships
FOR SELECT
TO authenticated
USING (organization_id IN (SELECT public.get_user_org_ids()));

-- INSERT: Only Admins can add members directly
CREATE POLICY memberships_insert_policy ON public.memberships
FOR INSERT
TO authenticated
WITH CHECK (public.has_org_role(organization_id, ARRAY['admin']));

-- UPDATE: Only Admins can update membership roles or status
CREATE POLICY memberships_update_policy ON public.memberships
FOR UPDATE
TO authenticated
USING (public.has_org_role(organization_id, ARRAY['admin']))
WITH CHECK (public.has_org_role(organization_id, ARRAY['admin']));

-- DELETE: Only Admins can delete a membership
CREATE POLICY memberships_delete_policy ON public.memberships
FOR DELETE
TO authenticated
USING (public.has_org_role(organization_id, ARRAY['admin']));

-- ----------------------------------------------------------------------------
-- 9.5 Invitations Policies
-- ----------------------------------------------------------------------------

-- SELECT: Only Organization Admins can view invitation records for their organization
CREATE POLICY invitations_select_policy ON public.invitations
FOR SELECT
TO authenticated
USING (public.has_org_role(organization_id, ARRAY['admin']));

-- INSERT: Only Organization Admins can issue invitations
CREATE POLICY invitations_insert_policy ON public.invitations
FOR INSERT
TO authenticated
WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin'])
    AND invited_by = auth.uid()
);

-- UPDATE: Only Organization Admins can revoke/modify invitations
CREATE POLICY invitations_update_policy ON public.invitations
FOR UPDATE
TO authenticated
USING (public.has_org_role(organization_id, ARRAY['admin']))
WITH CHECK (public.has_org_role(organization_id, ARRAY['admin']));

-- DELETE: Only Organization Admins can delete invitations
CREATE POLICY invitations_delete_policy ON public.invitations
FOR DELETE
TO authenticated
USING (public.has_org_role(organization_id, ARRAY['admin']));

-- ============================================================================
-- 10. GRANTS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;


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


-- ============================================================================
-- Migration: 20261129000006_notifications_and_preferences.sql
-- Description: In-App Notifications, Profile Preferences, and Organization Settings
-- ============================================================================

-- 1. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    recipient_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
    message TEXT NOT NULL,
    link_url TEXT,
    category TEXT NOT NULL DEFAULT 'general' CHECK (category IN (
        'general',
        'task_assignment',
        'task_due',
        'task_overdue',
        'contact_assignment',
        'ai_proposal_ready',
        'ai_proposal_failed',
        'team_invitation',
        'role_change'
    )),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient 
ON public.notifications (organization_id, recipient_user_id, is_read, created_at DESC);

-- 2. ADD PREFERENCES TO PROFILES IF NOT PRESENT
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{"theme":"system","date_format":"YYYY-MM-DD","email_notifications":true,"in_app_notifications":true}'::jsonb;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Notifications Policies
CREATE POLICY "Users view own notifications within their organization"
    ON public.notifications FOR SELECT
    USING (
        organization_id IN (SELECT get_user_org_ids()) 
        AND recipient_user_id = auth.uid()
    );

CREATE POLICY "Members insert notifications in own org"
    ON public.notifications FOR INSERT
    WITH CHECK (
        organization_id IN (SELECT get_user_org_ids())
    );

CREATE POLICY "Users update own notifications"
    ON public.notifications FOR UPDATE
    USING (
        organization_id IN (SELECT get_user_org_ids()) 
        AND recipient_user_id = auth.uid()
    );

CREATE POLICY "Users delete own notifications"
    ON public.notifications FOR DELETE
    USING (
        organization_id IN (SELECT get_user_org_ids()) 
        AND recipient_user_id = auth.uid()
    );

-- Organization Settings Policies (if not declared in migration 1)
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'organization_settings' AND policyname = 'Members view own organization settings'
    ) THEN
        CREATE POLICY "Members view own organization settings"
            ON public.organization_settings FOR SELECT
            USING (organization_id IN (SELECT get_user_org_ids()));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'organization_settings' AND policyname = 'Admins update organization settings'
    ) THEN
        CREATE POLICY "Admins update organization settings"
            ON public.organization_settings FOR UPDATE
            USING (
                organization_id IN (SELECT get_user_org_ids())
                AND has_org_role(organization_id, 'admin')
            );
    END IF;
END $$;


-- ============================================================================
-- Migration: 20261203000007_track_a_live_ops.sql
-- Description: Track A Live Operations:
--   1. inbound_inquiries (persistent /contact lead storage)
--   2. platform_site_content (Platform-Admin-only editable /pricing, /privacy, /terms)
--   3. storage.buckets & storage.objects RLS for private 'business-cards' bucket
-- ============================================================================

-- 1. INBOUND INQUIRIES (Public Contact Form Persistence)
CREATE TABLE IF NOT EXISTS public.inbound_inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trace_id TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    company_name TEXT NOT NULL,
    country TEXT,
    team_size TEXT NOT NULL,
    interested_plan TEXT NOT NULL,
    message TEXT,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'responded', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inbound_inquiries_created ON public.inbound_inquiries (created_at DESC);

ALTER TABLE public.inbound_inquiries ENABLE ROW LEVEL SECURITY;
-- No public/tenant SELECT or INSERT policies: written strictly server-side by /api/contact.

-- 2. PLATFORM SITE CONTENT (Editable exclusively by Platform Owner Admins)
CREATE TABLE IF NOT EXISTS public.platform_site_content (
    key TEXT PRIMARY KEY CHECK (key IN ('pricing', 'privacy', 'terms')),
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by_email TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read published site content" ON public.platform_site_content;
CREATE POLICY "Public can read published site content"
    ON public.platform_site_content FOR SELECT
    USING (true);
-- Mutations allowed ONLY via server route /api/platform/content after PLATFORM_ADMIN_EMAILS check.

-- 3. PRIVATE STORAGE BUCKET & TENANT RLS POLICIES (business-cards)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'business-cards',
    'business-cards',
    false,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Tenant members read own org card images" ON storage.objects;
CREATE POLICY "Tenant members read own org card images"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'business-cards' AND
        (storage.foldername(name))[1] IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Tenant members upload own org card images" ON storage.objects;
CREATE POLICY "Tenant members upload own org card images"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'business-cards' AND
        (storage.foldername(name))[1] IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Managers and admins delete own org card images" ON storage.objects;
CREATE POLICY "Managers and admins delete own org card images"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'business-cards' AND
        EXISTS (
            SELECT 1 FROM public.memberships m
            WHERE m.user_id = auth.uid()
              AND m.status = 'active'
              AND m.role IN ('admin', 'manager')
              AND m.organization_id::text = (storage.foldername(name))[1]
        )
    );


-- ============================================================================
-- Migration: 20261203000008_m0_knowledge_rbac_whatsapp.sql
-- Description: Milestone M0 â€” Approved Company Knowledge Library, Finance Role
--              & Granular RBAC Permissions, Configurable Post-Meeting SLA, and
--              WhatsApp Draft Channel & Knowledge Citation Tracking
-- ============================================================================

-- ============================================================================
-- 1. EXTEND MEMBERSHIPS & INVITATIONS FOR FINANCE ROLE + GRANULAR PERMISSIONS
-- ============================================================================

-- Safely replace existing role CHECK constraint on memberships
DO $$
DECLARE
    con_name TEXT;
BEGIN
    SELECT c.conname INTO con_name
    FROM pg_constraint c
    WHERE c.conrelid = 'public.memberships'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%role%';

    IF con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.memberships DROP CONSTRAINT %I', con_name);
    END IF;
END $$;

ALTER TABLE public.memberships
    ADD CONSTRAINT memberships_role_check
    CHECK (role IN ('admin', 'manager', 'employee', 'finance'));

-- Granular permission flags on memberships
ALTER TABLE public.memberships
    ADD COLUMN IF NOT EXISTS can_confirm_payments BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS can_view_internal_costs BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS can_approve_quotations BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS max_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0
        CHECK (max_discount_pct >= 0 AND max_discount_pct <= 100);

-- Backfill existing admins with full granular authorities
UPDATE public.memberships
SET
    can_confirm_payments = TRUE,
    can_view_internal_costs = TRUE,
    can_approve_quotations = TRUE,
    max_discount_pct = 100
WHERE role = 'admin';

-- Backfill existing managers with quotation approval authority if unset
UPDATE public.memberships
SET
    can_approve_quotations = TRUE,
    max_discount_pct = GREATEST(max_discount_pct, 25)
WHERE role = 'manager' AND can_approve_quotations = FALSE;

-- Safely replace existing role CHECK constraint on invitations
DO $$
DECLARE
    con_name TEXT;
BEGIN
    SELECT c.conname INTO con_name
    FROM pg_constraint c
    WHERE c.conrelid = 'public.invitations'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%role%';

    IF con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.invitations DROP CONSTRAINT %I', con_name);
    END IF;
END $$;

ALTER TABLE public.invitations
    ADD CONSTRAINT invitations_role_check
    CHECK (role IN ('admin', 'manager', 'employee', 'finance'));

-- Update onboarding RPC so workspace creators receive full granular flags
CREATE OR REPLACE FUNCTION public.create_organization_with_admin(
    org_name TEXT,
    org_slug TEXT,
    creator_user_id UUID,
    user_full_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_org_id UUID;
    clean_slug TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = creator_user_id) THEN
        RAISE EXCEPTION 'User % does not exist in authentication store', creator_user_id;
    END IF;

    INSERT INTO public.profiles (id, full_name)
    VALUES (creator_user_id, COALESCE(user_full_name, 'Workspace Admin'))
    ON CONFLICT (id) DO UPDATE SET
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

    clean_slug := lower(trim(regexp_replace(org_slug, '[^a-zA-Z0-9-]', '-', 'g')));

    INSERT INTO public.organizations (name, slug)
    VALUES (trim(org_name), clean_slug)
    RETURNING id INTO new_org_id;

    INSERT INTO public.organization_settings (
        organization_id,
        default_currency,
        default_timezone,
        default_followup_hours,
        default_max_discount_pct,
        default_incoterm
    )
    VALUES (new_org_id, 'USD', 'UTC', 24, 10, 'FOB');

    INSERT INTO public.memberships (
        organization_id,
        user_id,
        role,
        status,
        can_confirm_payments,
        can_view_internal_costs,
        can_approve_quotations,
        max_discount_pct
    )
    VALUES (new_org_id, creator_user_id, 'admin', 'active', TRUE, TRUE, TRUE, 100);

    RETURN jsonb_build_object(
        'organization_id', new_org_id,
        'organization_name', org_name,
        'slug', clean_slug,
        'role', 'admin'
    );
END;
$$;

-- ============================================================================
-- 2. EXTEND ORGANIZATION SETTINGS (CONFIGURABLE SLA & COMMERCIAL GOVERNANCE)
-- ============================================================================

ALTER TABLE public.organization_settings
    ADD COLUMN IF NOT EXISTS default_followup_hours INT NOT NULL DEFAULT 24
        CHECK (default_followup_hours >= 1 AND default_followup_hours <= 720),
    ADD COLUMN IF NOT EXISTS default_max_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 10
        CHECK (default_max_discount_pct >= 0 AND default_max_discount_pct <= 100),
    ADD COLUMN IF NOT EXISTS seller_legal_name TEXT,
    ADD COLUMN IF NOT EXISTS seller_tax_id TEXT,
    ADD COLUMN IF NOT EXISTS seller_address TEXT,
    ADD COLUMN IF NOT EXISTS seller_bank_details TEXT,
    ADD COLUMN IF NOT EXISTS default_incoterm TEXT NOT NULL DEFAULT 'FOB';

-- ============================================================================
-- 3. APPROVED COMPANY KNOWLEDGE LIBRARY (TENANT-ISOLATED + VERSIONED)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.knowledge_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
    category TEXT NOT NULL CHECK (category IN (
        'product_spec',
        'buyer_material',
        'internal_guidance',
        'certificate',
        'comm_template',
        'planned_launch'
    )),
    visibility TEXT NOT NULL DEFAULT 'buyer_safe' CHECK (visibility IN ('buyer_safe', 'internal_only')),
    approval_status TEXT NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft', 'approved', 'retired')),
    current_version INT NOT NULL DEFAULT 1 CHECK (current_version >= 1),
    sku_code TEXT,
    content TEXT NOT NULL CHECK (char_length(trim(content)) >= 1),
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    approved_by UUID REFERENCES public.profiles(id),
    approved_at TIMESTAMPTZ,
    review_due_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_knowledge_items_org_lookup
    ON public.knowledge_items (organization_id, approval_status, visibility, category);

CREATE INDEX IF NOT EXISTS idx_knowledge_items_expiry
    ON public.knowledge_items (organization_id, expires_at)
    WHERE approval_status = 'approved';

CREATE TABLE IF NOT EXISTS public.knowledge_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    knowledge_item_id UUID NOT NULL,
    version_number INT NOT NULL CHECK (version_number >= 1),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    visibility TEXT NOT NULL CHECK (visibility IN ('buyer_safe', 'internal_only')),
    change_notes TEXT,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, knowledge_item_id, version_number),
    CONSTRAINT fk_knowledge_versions_item FOREIGN KEY (organization_id, knowledge_item_id)
        REFERENCES public.knowledge_items (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_knowledge_versions_item
    ON public.knowledge_versions (organization_id, knowledge_item_id, version_number DESC);

-- RLS Policies for Knowledge Library
ALTER TABLE public.knowledge_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org knowledge items" ON public.knowledge_items;
CREATE POLICY "Members view org knowledge items"
    ON public.knowledge_items FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create draft or managers publish knowledge" ON public.knowledge_items;
CREATE POLICY "Members create draft or managers publish knowledge"
    ON public.knowledge_items FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND created_by = auth.uid()
        AND (
            approval_status = 'draft'
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Owners update own drafts or managers/admins update knowledge" ON public.knowledge_items;
CREATE POLICY "Owners update own drafts or managers/admins update knowledge"
    ON public.knowledge_items FOR UPDATE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (
            public.has_org_role(organization_id, ARRAY['admin', 'manager'])
            OR (
                (owner_user_id = auth.uid() OR created_by = auth.uid())
                AND approval_status = 'draft'
            )
        )
    )
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (
            public.has_org_role(organization_id, ARRAY['admin', 'manager'])
            OR approval_status = 'draft'
        )
    );

DROP POLICY IF EXISTS "Managers and admins delete knowledge items" ON public.knowledge_items;
CREATE POLICY "Managers and admins delete knowledge items"
    ON public.knowledge_items FOR DELETE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    );

DROP POLICY IF EXISTS "Members view org knowledge versions" ON public.knowledge_versions;
CREATE POLICY "Members view org knowledge versions"
    ON public.knowledge_versions FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org knowledge versions" ON public.knowledge_versions;
CREATE POLICY "Members insert org knowledge versions"
    ON public.knowledge_versions FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND created_by = auth.uid()
    );

-- ============================================================================
-- 4. WHATSAPP DRAFT CHANNEL & KNOWLEDGE CITATIONS ON EMAIL DRAFTS
-- ============================================================================

-- Allow recipient_email to be null for phone/WhatsApp-only contacts while keeping length check when present
ALTER TABLE public.email_drafts ALTER COLUMN recipient_email DROP NOT NULL;

DO $$
DECLARE
    con_name TEXT;
BEGIN
    SELECT c.conname INTO con_name
    FROM pg_constraint c
    WHERE c.conrelid = 'public.email_drafts'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%recipient_email%';

    IF con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.email_drafts DROP CONSTRAINT %I', con_name);
    END IF;
END $$;

ALTER TABLE public.email_drafts
    ADD CONSTRAINT email_drafts_recipient_email_check
    CHECK (recipient_email IS NULL OR char_length(trim(recipient_email)) >= 3);

ALTER TABLE public.email_drafts
    ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'email'
        CHECK (channel IN ('email', 'whatsapp')),
    ADD COLUMN IF NOT EXISTS recipient_phone TEXT,
    ADD COLUMN IF NOT EXISTS whatsapp_body TEXT,
    ADD COLUMN IF NOT EXISTS referenced_knowledge_items JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Extend activity events enum to allow WhatsApp copy/open audit logging
DO $$
DECLARE
    con_name TEXT;
BEGIN
    SELECT c.conname INTO con_name
    FROM pg_constraint c
    WHERE c.conrelid = 'public.email_activity_events'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%event_type%';

    IF con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.email_activity_events DROP CONSTRAINT %I', con_name);
    END IF;
END $$;

ALTER TABLE public.email_activity_events
    ADD CONSTRAINT email_activity_events_event_type_check
    CHECK (event_type IN (
        'created',
        'edited',
        'regenerated',
        'manually_marked_sent',
        'manually_recorded_reply',
        'archived',
        'whatsapp_copied',
        'whatsapp_opened'
    ));

-- Ensure authenticated role can access newly created tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_items TO authenticated;
GRANT SELECT, INSERT ON public.knowledge_versions TO authenticated;
GRANT ALL ON public.knowledge_items TO service_role;
GRANT ALL ON public.knowledge_versions TO service_role;


-- ============================================================================
-- Migration: 20261203000009_m1_imports_and_buyer_briefs.sql
-- Description: Milestone M1 â€” Customer CSV Import Staging + Duplicate Guard
--              & Multi-Line Export Buyer Briefs linked to Opportunities
-- ============================================================================

-- ============================================================================
-- 1. CSV IMPORT STAGING TABLES (NO SILENT OVERWRITES)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.import_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    file_name TEXT NOT NULL CHECK (char_length(trim(file_name)) >= 1),
    status TEXT NOT NULL DEFAULT 'staging' CHECK (status IN ('staging', 'validated', 'completed', 'failed')),
    column_mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_rows INT NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
    imported_count INT NOT NULL DEFAULT 0 CHECK (imported_count >= 0),
    skipped_duplicate_count INT NOT NULL DEFAULT 0 CHECK (skipped_duplicate_count >= 0),
    error_count INT NOT NULL DEFAULT 0 CHECK (error_count >= 0),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_import_batches_org_created
    ON public.import_batches (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.import_rows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL,
    row_number INT NOT NULL CHECK (row_number >= 1),
    raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    mapped_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    validation_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
    duplicate_match_info JSONB,
    resolution_action TEXT NOT NULL DEFAULT 'pending' CHECK (resolution_action IN (
        'pending',
        'create_new',
        'link_existing_company',
        'create_separate',
        'skip'
    )),
    outcome TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN (
        'pending',
        'imported',
        'skipped_duplicate',
        'error'
    )),
    created_company_id UUID,
    created_contact_id UUID,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_import_rows_batch FOREIGN KEY (organization_id, batch_id)
        REFERENCES public.import_batches (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_import_rows_company FOREIGN KEY (organization_id, created_company_id)
        REFERENCES public.external_companies (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_import_rows_contact FOREIGN KEY (organization_id, created_contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_import_rows_batch_row
    ON public.import_rows (organization_id, batch_id, row_number);

-- RLS Policies for Import Batches & Rows
ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_rows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org import batches" ON public.import_batches;
CREATE POLICY "Members view org import batches"
    ON public.import_batches FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org import batches" ON public.import_batches;
CREATE POLICY "Members create org import batches"
    ON public.import_batches FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND created_by = auth.uid()
    );

DROP POLICY IF EXISTS "Creators or managers/admins update import batches" ON public.import_batches;
CREATE POLICY "Creators or managers/admins update import batches"
    ON public.import_batches FOR UPDATE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (
            created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Managers and admins delete import batches" ON public.import_batches;
CREATE POLICY "Managers and admins delete import batches"
    ON public.import_batches FOR DELETE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    );

DROP POLICY IF EXISTS "Members view org import rows" ON public.import_rows;
CREATE POLICY "Members view org import rows"
    ON public.import_rows FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org import rows" ON public.import_rows;
CREATE POLICY "Members insert org import rows"
    ON public.import_rows FOR INSERT
    TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members update org import rows" ON public.import_rows;
CREATE POLICY "Members update org import rows"
    ON public.import_rows FOR UPDATE
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

-- ============================================================================
-- 2. MULTI-LINE BUYER BRIEFS LINKED TO OPPORTUNITIES (DEALS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.buyer_briefs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    contact_id UUID,
    title TEXT NOT NULL DEFAULT 'Export Buyer Brief' CHECK (char_length(trim(title)) >= 2),
    destination_country VARCHAR(2),
    destination_port TEXT,
    requested_incoterm TEXT,
    requested_shipping_timing TEXT,
    current_supplier TEXT,
    reason_for_switch TEXT,
    buying_priority TEXT NOT NULL DEFAULT 'medium' CHECK (buying_priority IN ('low', 'medium', 'high', 'urgent')),
    missing_info JSONB NOT NULL DEFAULT '[]'::jsonb,
    general_notes TEXT,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    next_action TEXT,
    next_action_due_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, deal_id),
    CONSTRAINT fk_buyer_briefs_deal FOREIGN KEY (organization_id, deal_id)
        REFERENCES public.deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_buyer_briefs_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_buyer_briefs_org_deal
    ON public.buyer_briefs (organization_id, deal_id);

CREATE INDEX IF NOT EXISTS idx_buyer_briefs_org_priority
    ON public.buyer_briefs (organization_id, buying_priority, next_action_due_at);

CREATE TABLE IF NOT EXISTS public.buyer_brief_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    buyer_brief_id UUID NOT NULL,
    knowledge_item_id UUID,
    sku_code TEXT,
    product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
    quality_grade TEXT,
    specifications TEXT,
    packaging_format TEXT,
    pack_size TEXT,
    units_per_case INT CHECK (units_per_case IS NULL OR units_per_case > 0),
    label_language TEXT,
    initial_order_qty NUMERIC(14, 2) CHECK (initial_order_qty IS NULL OR initial_order_qty >= 0),
    initial_qty_unit TEXT,
    annual_volume_qty NUMERIC(14, 2) CHECK (annual_volume_qty IS NULL OR annual_volume_qty >= 0),
    annual_volume_unit TEXT,
    forecast_notes TEXT,
    target_price_value NUMERIC(14, 4) CHECK (target_price_value IS NULL OR target_price_value >= 0),
    target_price_currency VARCHAR(3),
    line_notes TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_brief_items_brief FOREIGN KEY (organization_id, buyer_brief_id)
        REFERENCES public.buyer_briefs (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_brief_items_knowledge FOREIGN KEY (organization_id, knowledge_item_id)
        REFERENCES public.knowledge_items (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_buyer_brief_items_brief
    ON public.buyer_brief_items (organization_id, buyer_brief_id, sort_order);

-- RLS Policies for Buyer Briefs & Multi-Product Items
ALTER TABLE public.buyer_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_brief_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org buyer briefs" ON public.buyer_briefs;
CREATE POLICY "Members view org buyer briefs"
    ON public.buyer_briefs FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org buyer briefs" ON public.buyer_briefs;
CREATE POLICY "Members create org buyer briefs"
    ON public.buyer_briefs FOR INSERT
    TO authenticated
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND created_by = auth.uid()
    );

DROP POLICY IF EXISTS "Owner or managers/admins update buyer briefs" ON public.buyer_briefs;
CREATE POLICY "Owner or managers/admins update buyer briefs"
    ON public.buyer_briefs FOR UPDATE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (
            owner_user_id = auth.uid()
            OR created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Managers and admins delete buyer briefs" ON public.buyer_briefs;
CREATE POLICY "Managers and admins delete buyer briefs"
    ON public.buyer_briefs FOR DELETE
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND public.has_org_role(organization_id, ARRAY['admin', 'manager'])
    );

DROP POLICY IF EXISTS "Members view org buyer brief items" ON public.buyer_brief_items;
CREATE POLICY "Members view org buyer brief items"
    ON public.buyer_brief_items FOR SELECT
    TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Brief editors manage buyer brief items" ON public.buyer_brief_items;
CREATE POLICY "Brief editors manage buyer brief items"
    ON public.buyer_brief_items FOR ALL
    TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND EXISTS (
            SELECT 1 FROM public.buyer_briefs bb
            WHERE bb.id = buyer_brief_id
              AND bb.organization_id = organization_id
              AND (
                  bb.owner_user_id = auth.uid()
                  OR bb.created_by = auth.uid()
                  OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
              )
        )
    )
    WITH CHECK (
        organization_id IN (SELECT public.get_user_org_ids())
        AND EXISTS (
            SELECT 1 FROM public.buyer_briefs bb
            WHERE bb.id = buyer_brief_id
              AND bb.organization_id = organization_id
              AND (
                  bb.owner_user_id = auth.uid()
                  OR bb.created_by = auth.uid()
                  OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
              )
        )
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.import_batches TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.import_rows TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.buyer_briefs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.buyer_brief_items TO authenticated;

GRANT ALL ON public.import_batches TO service_role;
GRANT ALL ON public.import_rows TO service_role;
GRANT ALL ON public.buyer_briefs TO service_role;
GRANT ALL ON public.buyer_brief_items TO service_role;


-- ============================================================================
-- Migration: 20261203000010_m2_samples_and_sla_alerts.sql
-- Description: Milestone M2 â€” Sample Dispatch Tracking, Per-Product Buyer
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


-- ============================================================================
-- Migration: 20261203000011_m3_quotations_and_artworks.sql
-- Description: Milestone M3 â€” Structured Quotation Builder (Price Lists,
--              Versions, Alternatives, Charges, Cost/Margin Controls),
--              Packaging Artwork Approvals, and Private Storage Buckets
-- ============================================================================

-- ============================================================================
-- 1. TENANT PRICE LISTS (SELF-SERVICE CATALOG PRICING)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.price_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    default_incoterm TEXT NOT NULL DEFAULT 'FOB',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    effective_from DATE,
    effective_to DATE,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.price_list_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    price_list_id UUID NOT NULL,
    knowledge_item_id UUID,
    sku_code TEXT,
    product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
    quality_grade TEXT,
    packaging_format TEXT,
    pack_size TEXT,
    unit TEXT NOT NULL DEFAULT 'cartons',
    moq NUMERIC(14, 2) CHECK (moq IS NULL OR moq >= 0),
    unit_price NUMERIC(14, 4) NOT NULL CHECK (unit_price >= 0),
    internal_unit_cost NUMERIC(14, 4) CHECK (internal_unit_cost IS NULL OR internal_unit_cost >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_price_list_items_list FOREIGN KEY (organization_id, price_list_id)
        REFERENCES public.price_lists (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_price_list_items_knowledge FOREIGN KEY (organization_id, knowledge_item_id)
        REFERENCES public.knowledge_items (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_price_list_items_list
    ON public.price_list_items (organization_id, price_list_id);

-- ============================================================================
-- 2. QUOTATIONS, VERSIONS, ALTERNATIVES, LINE ITEMS & CHARGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.quotations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    contact_id UUID,
    quote_number TEXT NOT NULL,
    current_version INT NOT NULL DEFAULT 1 CHECK (current_version >= 1),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
        'draft',
        'pending_approval',
        'approved',
        'sent',
        'accepted',
        'declined',
        'expired',
        'superseded'
    )),
    validity_date DATE,
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    payment_terms TEXT,
    incoterm TEXT NOT NULL DEFAULT 'FOB',
    named_place TEXT,
    confirmed_dispatch_timing TEXT,
    exclusions TEXT,
    seller_header_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    external_pdf_path TEXT,
    external_pdf_name TEXT,
    accepted_po_ref TEXT,
    acceptance_evidence_notes TEXT,
    accepted_at TIMESTAMPTZ,
    approved_by UUID REFERENCES public.profiles(id),
    approved_at TIMESTAMPTZ,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, quote_number),
    CONSTRAINT fk_quotations_deal FOREIGN KEY (organization_id, deal_id)
        REFERENCES public.deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quotations_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_quotations_org_status
    ON public.quotations (organization_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_quotations_org_deal
    ON public.quotations (organization_id, deal_id);

CREATE TABLE IF NOT EXISTS public.quotation_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    version_number INT NOT NULL CHECK (version_number >= 1),
    status_at_snapshot TEXT NOT NULL,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    totals_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    snapshot_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    change_notes TEXT,
    approved_by UUID REFERENCES public.profiles(id),
    approved_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, quotation_id, version_number),
    CONSTRAINT fk_quotation_versions_quote FOREIGN KEY (organization_id, quotation_id)
        REFERENCES public.quotations (organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.quotation_alternatives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    version_number INT NOT NULL DEFAULT 1,
    label TEXT NOT NULL DEFAULT 'Option A' CHECK (char_length(trim(label)) >= 1),
    notes TEXT,
    is_selected_by_buyer BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_quote_alts_quote FOREIGN KEY (organization_id, quotation_id)
        REFERENCES public.quotations (organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.quotation_line_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    version_number INT NOT NULL DEFAULT 1,
    alternative_id UUID NOT NULL,
    knowledge_item_id UUID,
    price_list_item_id UUID,
    sku_code TEXT,
    product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
    quality_grade TEXT,
    certifications TEXT,
    packaging_format TEXT,
    pack_size TEXT,
    units_per_case INT,
    label_language TEXT,
    quantity NUMERIC(14, 2) NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL DEFAULT 'cartons',
    moq NUMERIC(14, 2),
    unit_price NUMERIC(14, 4) NOT NULL CHECK (unit_price >= 0),
    discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct <= 100),
    tax_pct NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (tax_pct >= 0 AND tax_pct <= 100),
    internal_unit_cost NUMERIC(14, 4) CHECK (internal_unit_cost IS NULL OR internal_unit_cost >= 0),
    line_total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_quote_lines_quote FOREIGN KEY (organization_id, quotation_id)
        REFERENCES public.quotations (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quote_lines_alt FOREIGN KEY (organization_id, alternative_id)
        REFERENCES public.quotation_alternatives (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quote_lines_knowledge FOREIGN KEY (organization_id, knowledge_item_id)
        REFERENCES public.knowledge_items (organization_id, id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.quotation_charges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    quotation_id UUID NOT NULL,
    version_number INT NOT NULL DEFAULT 1,
    alternative_id UUID NOT NULL,
    charge_type TEXT NOT NULL CHECK (charge_type IN ('freight', 'insurance', 'packaging', 'inspection', 'documentation', 'other')),
    label TEXT NOT NULL CHECK (char_length(trim(label)) >= 1),
    handling_status TEXT NOT NULL DEFAULT 'awaiting_confirmation' CHECK (handling_status IN (
        'included',
        'separate',
        'excluded',
        'awaiting_confirmation'
    )),
    is_required BOOLEAN NOT NULL DEFAULT TRUE,
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    notes TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_quote_charges_quote FOREIGN KEY (organization_id, quotation_id)
        REFERENCES public.quotations (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_quote_charges_alt FOREIGN KEY (organization_id, alternative_id)
        REFERENCES public.quotation_alternatives (organization_id, id) ON DELETE CASCADE
);

-- ============================================================================
-- 3. PACKAGING & PRODUCT ARTWORK APPROVALS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.artworks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    deal_id UUID,
    contact_id UUID,
    sku_code TEXT,
    product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
    packaging_format TEXT,
    current_version INT NOT NULL DEFAULT 1 CHECK (current_version >= 1),
    status TEXT NOT NULL DEFAULT 'preparing' CHECK (status IN (
        'preparing',
        'internal_review',
        'customer_review',
        'approved',
        'changes_requested'
    )),
    approved_file_locked BOOLEAN NOT NULL DEFAULT FALSE,
    approved_by UUID REFERENCES public.profiles(id),
    approved_at TIMESTAMPTZ,
    approval_evidence_notes TEXT,
    confirmed_production_date DATE,
    confirmed_dispatch_date DATE,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_artworks_deal FOREIGN KEY (organization_id, deal_id)
        REFERENCES public.deals (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_artworks_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.artwork_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    artwork_id UUID NOT NULL,
    version_number INT NOT NULL CHECK (version_number >= 1),
    file_name TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    mime_type TEXT,
    file_size_bytes INT,
    status_snapshot TEXT NOT NULL,
    change_notes TEXT,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, artwork_id, version_number),
    CONSTRAINT fk_artwork_versions_artwork FOREIGN KEY (organization_id, artwork_id)
        REFERENCES public.artworks (organization_id, id) ON DELETE CASCADE
);

-- ============================================================================
-- 4. RLS POLICIES (TENANT ISOLATION + GOVERNANCE GATES)
-- ============================================================================

ALTER TABLE public.price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_alternatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artworks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artwork_versions ENABLE ROW LEVEL SECURITY;

-- Price Lists (All org members read; Managers/Admins manage)
DROP POLICY IF EXISTS "Members view org price lists" ON public.price_lists;
CREATE POLICY "Members view org price lists"
    ON public.price_lists FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Managers and admins manage price lists" ON public.price_lists;
CREATE POLICY "Managers and admins manage price lists"
    ON public.price_lists FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin', 'manager']))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin', 'manager']));

DROP POLICY IF EXISTS "Members view org price list items" ON public.price_list_items;
CREATE POLICY "Members view org price list items"
    ON public.price_list_items FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Managers and admins manage price list items" ON public.price_list_items;
CREATE POLICY "Managers and admins manage price list items"
    ON public.price_list_items FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin', 'manager']))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin', 'manager']));

-- Quotations & Child Tables
DROP POLICY IF EXISTS "Members view org quotations" ON public.quotations;
CREATE POLICY "Members view org quotations"
    ON public.quotations FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org quotations" ON public.quotations;
CREATE POLICY "Members create org quotations"
    ON public.quotations FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Owners or managers/admins update quotations" ON public.quotations;
CREATE POLICY "Owners or managers/admins update quotations"
    ON public.quotations FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR created_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Members view org quotation versions" ON public.quotation_versions;
CREATE POLICY "Members view org quotation versions"
    ON public.quotation_versions FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org quotation versions" ON public.quotation_versions;
CREATE POLICY "Members insert org quotation versions"
    ON public.quotation_versions FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Members manage org quotation alternatives" ON public.quotation_alternatives;
CREATE POLICY "Members manage org quotation alternatives"
    ON public.quotation_alternatives FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org quotation line items" ON public.quotation_line_items;
CREATE POLICY "Members manage org quotation line items"
    ON public.quotation_line_items FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org quotation charges" ON public.quotation_charges;
CREATE POLICY "Members manage org quotation charges"
    ON public.quotation_charges FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Artworks & Versions
DROP POLICY IF EXISTS "Members view org artworks" ON public.artworks;
CREATE POLICY "Members view org artworks"
    ON public.artworks FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org artworks" ON public.artworks;
CREATE POLICY "Members create org artworks"
    ON public.artworks FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Owners or managers/admins update artworks" ON public.artworks;
CREATE POLICY "Owners or managers/admins update artworks"
    ON public.artworks FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR created_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Members view org artwork versions" ON public.artwork_versions;
CREATE POLICY "Members view org artwork versions"
    ON public.artwork_versions FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org artwork versions" ON public.artwork_versions;
CREATE POLICY "Members insert org artwork versions"
    ON public.artwork_versions FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND uploaded_by = auth.uid());

-- ============================================================================
-- 5. PRIVATE STORAGE BUCKETS & TENANT RLS (quotation-files, artwork-files)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('quotation-files', 'quotation-files', false, 15728640, ARRAY['application/pdf']),
    ('artwork-files', 'artwork-files', false, 20971520, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Tenant members read own quotation and artwork files" ON storage.objects;
CREATE POLICY "Tenant members read own quotation and artwork files"
    ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id IN ('quotation-files', 'artwork-files')
        AND (storage.foldername(name))[1] IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Tenant members upload own quotation and artwork files" ON storage.objects;
CREATE POLICY "Tenant members upload own quotation and artwork files"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id IN ('quotation-files', 'artwork-files')
        AND (storage.foldername(name))[1] IN (SELECT public.get_user_org_ids()::text)
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_lists TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_list_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotations TO authenticated;
GRANT SELECT, INSERT ON public.quotation_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_alternatives TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_line_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_charges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.artworks TO authenticated;
GRANT SELECT, INSERT ON public.artwork_versions TO authenticated;

GRANT ALL ON public.price_lists, public.price_list_items, public.quotations, public.quotation_versions,
    public.quotation_alternatives, public.quotation_line_items, public.quotation_charges,
    public.artworks, public.artwork_versions TO service_role;


-- ============================================================================
-- Migration: 20261203000012_m4_orders_and_shipments.sql
-- Description: Milestone M4 â€” Export Orders, Partial Shipments, Configurable
--              Tenant Shipment Milestone Templates, Original vs Estimate/Actual
--              Milestone Tracking, and Append-Only Milestone Date History
-- ============================================================================

-- ============================================================================
-- 1. EXPORT ORDERS & MULTI-LINE ORDER ITEMS (INDEPENDENT STATUS AXES)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    quotation_id UUID,
    quotation_version INTEGER,
    accepted_alternative_id UUID,
    contact_id UUID,
    external_company_id UUID,
    order_number TEXT NOT NULL,
    customer_po_ref TEXT,
    currency_code VARCHAR(3) NOT NULL DEFAULT 'USD',
    incoterm TEXT NOT NULL DEFAULT 'FOB',
    named_place TEXT,
    payment_terms TEXT,
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    confirmed_production_date DATE,
    confirmed_dispatch_date DATE,
    order_status TEXT NOT NULL DEFAULT 'draft_order'
        CHECK (order_status IN (
            'draft_order',
            'confirmed',
            'in_production',
            'partially_shipped',
            'fully_shipped',
            'closed',
            'cancelled'
        )),
    shipment_summary_status TEXT NOT NULL DEFAULT 'not_started'
        CHECK (shipment_summary_status IN ('not_started', 'partially_shipped', 'fully_shipped')),
    payment_summary_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (payment_summary_status IN ('pending', 'partial', 'paid', 'overdue')),
    notes TEXT,
    next_action TEXT,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, order_number),
    CONSTRAINT fk_orders_deal FOREIGN KEY (organization_id, deal_id)
        REFERENCES public.deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_orders_quotation FOREIGN KEY (organization_id, quotation_id)
        REFERENCES public.quotations (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_orders_company FOREIGN KEY (organization_id, external_company_id)
        REFERENCES public.external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_org_deal
    ON public.orders (organization_id, deal_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.order_line_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    quotation_line_item_id UUID,
    artwork_id UUID,
    sku_code TEXT,
    product_name TEXT NOT NULL CHECK (char_length(trim(product_name)) >= 1),
    packaging_format TEXT,
    pack_size TEXT,
    unit TEXT NOT NULL DEFAULT 'cartons',
    ordered_qty NUMERIC(14, 2) NOT NULL CHECK (ordered_qty > 0),
    shipped_qty NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (shipped_qty >= 0),
    unit_price NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    discount_pct NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct <= 100),
    tax_pct NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (tax_pct >= 0 AND tax_pct <= 100),
    internal_unit_cost NUMERIC(14, 4) CHECK (internal_unit_cost IS NULL OR internal_unit_cost >= 0),
    line_total NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (line_total >= 0),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_order_lines_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_order_lines_artwork FOREIGN KEY (organization_id, artwork_id)
        REFERENCES public.artworks (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_order_line_items_order
    ON public.order_line_items (organization_id, order_id, sort_order);

-- ============================================================================
-- 2. CONFIGURABLE TENANT SHIPMENT MILESTONE TEMPLATES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shipment_milestone_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    transport_mode TEXT NOT NULL DEFAULT 'sea'
        CHECK (transport_mode IN ('sea', 'air', 'land', 'courier', 'multimodal')),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

-- ============================================================================
-- 3. PARTIAL & FULL SHIPMENTS, MILESTONES & APPEND-ONLY DATE HISTORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shipments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    template_id UUID,
    shipment_number TEXT NOT NULL,
    transport_mode TEXT NOT NULL DEFAULT 'sea'
        CHECK (transport_mode IN ('sea', 'air', 'land', 'courier', 'multimodal')),
    carrier_name TEXT,
    booking_or_bl_number TEXT,
    container_number TEXT,
    origin_port TEXT,
    destination_port TEXT,
    shipment_status TEXT NOT NULL DEFAULT 'planned'
        CHECK (shipment_status IN (
            'planned',
            'in_transit',
            'customs_clearance',
            'delayed',
            'delivered',
            'cancelled'
        )),
    original_planned_etd DATE,
    latest_estimated_etd DATE,
    original_planned_eta DATE,
    latest_estimated_eta DATE,
    actual_departure_date DATE,
    actual_delivery_date DATE,
    allocated_lines JSONB NOT NULL DEFAULT '[]'::jsonb,
    update_source TEXT NOT NULL DEFAULT 'manual'
        CHECK (update_source IN ('manual', 'imported', 'external_api')),
    responsible_party TEXT,
    next_action TEXT,
    delay_reason TEXT,
    notes TEXT,
    owner_user_id UUID NOT NULL REFERENCES public.profiles(id),
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, shipment_number),
    CONSTRAINT fk_shipments_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_shipments_template FOREIGN KEY (organization_id, template_id)
        REFERENCES public.shipment_milestone_templates (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_shipments_org_order
    ON public.shipments (organization_id, order_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.shipment_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    shipment_id UUID NOT NULL,
    milestone_key TEXT NOT NULL,
    label TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'in_progress', 'completed', 'delayed', 'na')),
    original_planned_date DATE,
    latest_estimated_date DATE,
    actual_date DATE,
    delay_reason TEXT,
    responsible_party TEXT,
    next_action TEXT,
    update_source TEXT NOT NULL DEFAULT 'manual'
        CHECK (update_source IN ('manual', 'imported', 'external_api')),
    updated_by UUID REFERENCES public.profiles(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_milestones_shipment FOREIGN KEY (organization_id, shipment_id)
        REFERENCES public.shipments (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_shipment_milestones_shipment
    ON public.shipment_milestones (organization_id, shipment_id, sort_order);

CREATE TABLE IF NOT EXISTS public.milestone_date_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    milestone_id UUID NOT NULL,
    shipment_id UUID NOT NULL,
    previous_status TEXT,
    new_status TEXT,
    previous_estimated_date DATE,
    new_estimated_date DATE,
    previous_actual_date DATE,
    new_actual_date DATE,
    delay_reason TEXT,
    update_source TEXT NOT NULL DEFAULT 'manual'
        CHECK (update_source IN ('manual', 'imported', 'external_api')),
    note TEXT,
    updated_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_history_milestone FOREIGN KEY (organization_id, milestone_id)
        REFERENCES public.shipment_milestones (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_history_shipment FOREIGN KEY (organization_id, shipment_id)
        REFERENCES public.shipments (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_milestone_date_history_milestone
    ON public.milestone_date_history (organization_id, milestone_id, created_at DESC);

-- ============================================================================
-- 4. ROW-LEVEL SECURITY POLICIES (MULTI-TENANT ISOLATION)
-- ============================================================================

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_milestone_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_date_history ENABLE ROW LEVEL SECURITY;

-- Orders & Order Lines
DROP POLICY IF EXISTS "Members view org orders" ON public.orders;
CREATE POLICY "Members view org orders"
    ON public.orders FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org orders" ON public.orders;
CREATE POLICY "Members create org orders"
    ON public.orders FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Owners or managers/admins update orders" ON public.orders;
CREATE POLICY "Owners or managers/admins update orders"
    ON public.orders FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR created_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Members view org order line items" ON public.order_line_items;
CREATE POLICY "Members view org order line items"
    ON public.order_line_items FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org order line items" ON public.order_line_items;
CREATE POLICY "Members manage org order line items"
    ON public.order_line_items FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Shipment Templates
DROP POLICY IF EXISTS "Members view org milestone templates" ON public.shipment_milestone_templates;
CREATE POLICY "Members view org milestone templates"
    ON public.shipment_milestone_templates FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Managers and admins manage milestone templates" ON public.shipment_milestone_templates;
CREATE POLICY "Managers and admins manage milestone templates"
    ON public.shipment_milestone_templates FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin', 'manager']))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin', 'manager']));

-- Shipments & Milestones
DROP POLICY IF EXISTS "Members view org shipments" ON public.shipments;
CREATE POLICY "Members view org shipments"
    ON public.shipments FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org shipments" ON public.shipments;
CREATE POLICY "Members create org shipments"
    ON public.shipments FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Owners or managers/admins update shipments" ON public.shipments;
CREATE POLICY "Owners or managers/admins update shipments"
    ON public.shipments FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid() OR created_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

DROP POLICY IF EXISTS "Members view org shipment milestones" ON public.shipment_milestones;
CREATE POLICY "Members view org shipment milestones"
    ON public.shipment_milestones FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members manage org shipment milestones" ON public.shipment_milestones;
CREATE POLICY "Members manage org shipment milestones"
    ON public.shipment_milestones FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()));

-- Append-only Milestone Date History (no UPDATE or DELETE policies)
DROP POLICY IF EXISTS "Members view org milestone history" ON public.milestone_date_history;
CREATE POLICY "Members view org milestone history"
    ON public.milestone_date_history FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org milestone history" ON public.milestone_date_history;
CREATE POLICY "Members insert org milestone history"
    ON public.milestone_date_history FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND updated_by = auth.uid());

-- ============================================================================
-- 5. UPDATED_AT TRIGGER FUNCTION & TRIGGERS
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

DROP TRIGGER IF EXISTS update_orders_updated_at ON public.orders;
CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_order_line_items_updated_at ON public.order_line_items;
CREATE TRIGGER update_order_line_items_updated_at
    BEFORE UPDATE ON public.order_line_items
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_shipment_milestone_templates_updated_at ON public.shipment_milestone_templates;
CREATE TRIGGER update_shipment_milestone_templates_updated_at
    BEFORE UPDATE ON public.shipment_milestone_templates
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_shipments_updated_at ON public.shipments;
CREATE TRIGGER update_shipments_updated_at
    BEFORE UPDATE ON public.shipments
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_shipment_milestones_updated_at ON public.shipment_milestones;
CREATE TRIGGER update_shipment_milestones_updated_at
    BEFORE UPDATE ON public.shipment_milestones
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 6. GRANTS
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_line_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipment_milestone_templates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipment_milestones TO authenticated;
GRANT SELECT, INSERT ON public.milestone_date_history TO authenticated;

GRANT ALL ON public.orders, public.order_line_items, public.shipment_milestone_templates,
    public.shipments, public.shipment_milestones, public.milestone_date_history TO service_role;


-- ============================================================================
-- Migration: 20261203000013_m5_payment_visibility.sql
-- Description: Milestone M5 â€” Finance-Controlled Payment Visibility Ledger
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


-- ============================================================================
-- Migration: 20261204000014_b2_pilot_integrations_and_inbox_sync.sql
-- Description: Track B2-2 (Phase 15A) â€” Encrypted Single-Provider OAuth 2.0
--              Inbox Sync, Contact-Allowlist Privacy Storage, and Tenant
--              Source-of-Truth Mapping Configuration
-- ============================================================================

-- ============================================================================
-- 1. ENCRYPTED USER MAILBOX OAUTH CONNECTIONS (SINGLE PROVIDER PER ORG POLICY)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_email_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 'gmail'
        CHECK (provider IN ('gmail', 'outlook')),
    account_email TEXT NOT NULL,
    encrypted_access_token TEXT NOT NULL,
    encrypted_refresh_token TEXT,
    token_expires_at TIMESTAMPTZ,
    sync_mode TEXT NOT NULL DEFAULT 'allowlist_contacts_only'
        CHECK (sync_mode IN ('allowlist_contacts_only')),
    status TEXT NOT NULL DEFAULT 'connected'
        CHECK (status IN ('connected', 'disconnected', 'error')),
    last_synced_at TIMESTAMPTZ,
    last_sync_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, user_id)
);

-- ============================================================================
-- 2. TENANT SOURCE-OF-TRUTH & ERP/CSV IMPORT MAPPINGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_source_of_truth_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL
        CHECK (entity_type IN ('contacts', 'price_lists', 'orders', 'shipments', 'payments')),
    source_mode TEXT NOT NULL DEFAULT 'crm_native'
        CHECK (source_mode IN ('crm_native', 'csv_import', 'erp_webhook', 'carrier_api')),
    provider_label TEXT,
    field_mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    UNIQUE (organization_id, entity_type)
);

-- ============================================================================
-- 3. ALLOWLIST-FILTERED SYNCED EMAIL METADATA (CONTACT-SCOPED ONLY)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.synced_email_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    connection_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('gmail', 'outlook')),
    external_message_id TEXT NOT NULL,
    thread_id TEXT,
    direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    sender_email TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '(No Subject)',
    snippet TEXT,
    occurred_at TIMESTAMPTZ NOT NULL,
    synced_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, provider, external_message_id),
    CONSTRAINT fk_synced_email_connection FOREIGN KEY (organization_id, connection_id)
        REFERENCES public.tenant_email_connections (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_synced_email_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_synced_emails_contact
    ON public.synced_email_messages (organization_id, contact_id, occurred_at DESC);

-- ============================================================================
-- 4. ROW-LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE public.tenant_email_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_source_of_truth_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.synced_email_messages ENABLE ROW LEVEL SECURITY;

-- Users only manage their own mailbox OAuth connection within their active tenant
DROP POLICY IF EXISTS "Users manage own mailbox connection" ON public.tenant_email_connections;
CREATE POLICY "Users manage own mailbox connection"
    ON public.tenant_email_connections FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()) AND user_id = auth.uid())
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND user_id = auth.uid());

-- Source-of-truth mappings: readable by members, editable by Admins
DROP POLICY IF EXISTS "Members view source mappings" ON public.tenant_source_of_truth_mappings;
CREATE POLICY "Members view source mappings"
    ON public.tenant_source_of_truth_mappings FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Admins manage source mappings" ON public.tenant_source_of_truth_mappings;
CREATE POLICY "Admins manage source mappings"
    ON public.tenant_source_of_truth_mappings FOR ALL TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin']))
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND public.has_org_role(organization_id, ARRAY['admin']));

-- Allowlist-filtered emails scoped to tenant members
DROP POLICY IF EXISTS "Members view org allowlist synced emails" ON public.synced_email_messages;
CREATE POLICY "Members view org allowlist synced emails"
    ON public.synced_email_messages FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert own allowlist synced emails" ON public.synced_email_messages;
CREATE POLICY "Members insert own allowlist synced emails"
    ON public.synced_email_messages FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND synced_by = auth.uid());

-- ============================================================================
-- 5. TRIGGERS & GRANTS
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

DROP TRIGGER IF EXISTS update_tenant_email_connections_updated_at ON public.tenant_email_connections;
CREATE TRIGGER update_tenant_email_connections_updated_at
    BEFORE UPDATE ON public.tenant_email_connections
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_tenant_source_mappings_updated_at ON public.tenant_source_of_truth_mappings;
CREATE TRIGGER update_tenant_source_mappings_updated_at
    BEFORE UPDATE ON public.tenant_source_of_truth_mappings
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_email_connections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_source_of_truth_mappings TO authenticated;
GRANT SELECT, INSERT ON public.synced_email_messages TO authenticated;

GRANT ALL ON public.tenant_email_connections, public.tenant_source_of_truth_mappings,
    public.synced_email_messages TO service_role;


-- ============================================================================
-- Migration: 20261204000015_b2_buyer_portal.sql
-- Description: Track B2-3 â€” Token-Scoped Buyer-Facing Deal Portal
--              (SHA-256 Hashed Access Tokens, Expiry/Revocation, Granular
--              Share Toggles, Strict Tenant + Opportunity Pinning)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.buyer_portal_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    contact_id UUID,
    token_hash TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL DEFAULT 'Buyer Deal Room',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    last_accessed_at TIMESTAMPTZ,
    share_quotations BOOLEAN NOT NULL DEFAULT TRUE,
    share_artworks BOOLEAN NOT NULL DEFAULT TRUE,
    share_samples BOOLEAN NOT NULL DEFAULT TRUE,
    share_shipments BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_portal_links_deal FOREIGN KEY (organization_id, deal_id)
        REFERENCES public.deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_portal_links_contact FOREIGN KEY (organization_id, contact_id)
        REFERENCES public.contacts (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_buyer_portal_links_deal
    ON public.buyer_portal_links (organization_id, deal_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_buyer_portal_links_token_hash
    ON public.buyer_portal_links (token_hash) WHERE is_active = TRUE;

-- ============================================================================
-- ROW-LEVEL SECURITY POLICIES
-- ============================================================================

ALTER TABLE public.buyer_portal_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org buyer portal links" ON public.buyer_portal_links;
CREATE POLICY "Members view org buyer portal links"
    ON public.buyer_portal_links FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members create org buyer portal links" ON public.buyer_portal_links;
CREATE POLICY "Members create org buyer portal links"
    ON public.buyer_portal_links FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Creators or managers/admins update buyer portal links" ON public.buyer_portal_links;
CREATE POLICY "Creators or managers/admins update buyer portal links"
    ON public.buyer_portal_links FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            created_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager'])
        )
    );

-- ============================================================================
-- UPDATED_AT TRIGGER & GRANTS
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

DROP TRIGGER IF EXISTS update_buyer_portal_links_updated_at ON public.buyer_portal_links;
CREATE TRIGGER update_buyer_portal_links_updated_at
    BEFORE UPDATE ON public.buyer_portal_links
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE ON public.buyer_portal_links TO authenticated;
GRANT ALL ON public.buyer_portal_links TO service_role;


-- ============================================================================
-- Migration: 20261204000016_b2_outreach_and_discovery.sql
-- Description: Track B2-4 â€” Consent-Gated Outreach Campaigns, Public Unsubscribe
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
