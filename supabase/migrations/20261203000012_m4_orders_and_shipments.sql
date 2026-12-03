-- ============================================================================
-- Migration: 20261203000012_m4_orders_and_shipments.sql
-- Description: Milestone M4 — Export Orders, Partial Shipments, Configurable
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
