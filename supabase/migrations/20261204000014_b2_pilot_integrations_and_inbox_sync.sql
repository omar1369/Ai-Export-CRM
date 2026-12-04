-- ============================================================================
-- Migration: 20261204000014_b2_pilot_integrations_and_inbox_sync.sql
-- Description: Track B2-2 (Phase 15A) — Encrypted Single-Provider OAuth 2.0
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
