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
