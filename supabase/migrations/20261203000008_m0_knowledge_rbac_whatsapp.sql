-- ============================================================================
-- Migration: 20261203000008_m0_knowledge_rbac_whatsapp.sql
-- Description: Milestone M0 — Approved Company Knowledge Library, Finance Role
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
