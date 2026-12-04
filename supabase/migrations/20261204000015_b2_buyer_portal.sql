-- ============================================================================
-- Migration: 20261204000015_b2_buyer_portal.sql
-- Description: Track B2-3 — Token-Scoped Buyer-Facing Deal Portal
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
