-- ============================================================================
-- Migration: 20261203000009_m1_imports_and_buyer_briefs.sql
-- Description: Milestone M1 — Customer CSV Import Staging + Duplicate Guard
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
