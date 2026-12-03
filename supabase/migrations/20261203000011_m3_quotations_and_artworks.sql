-- ============================================================================
-- Migration: 20261203000011_m3_quotations_and_artworks.sql
-- Description: Milestone M3 — Structured Quotation Builder (Price Lists,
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
