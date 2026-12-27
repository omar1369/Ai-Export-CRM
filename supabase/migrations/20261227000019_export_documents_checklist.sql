-- Migration 19: Export Document Checklist & Private Storage Bucket
-- Tracks required shipping/export documents linked to orders & optional shipments,
-- with cross-field validation against order totals and buyer names.

CREATE TABLE IF NOT EXISTS public.order_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    shipment_id UUID,
    document_type TEXT NOT NULL CHECK (document_type IN (
        'production_report',
        'booking_confirmation',
        'packing_list',
        'bill_of_lading',
        'certificate_of_origin',
        'health_certificate',
        'halal_certificate',
        'commercial_invoice',
        'other'
    )),
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
        'missing',
        'draft',
        'issued',
        'verified',
        'sent'
    )),
    document_number TEXT,
    issued_date DATE,
    declared_buyer_name TEXT,
    declared_total_qty NUMERIC(14,2),
    declared_weight_kg NUMERIC(14,2),
    storage_path TEXT,
    original_filename TEXT,
    mime_type TEXT,
    size_bytes INTEGER,
    notes TEXT,
    verified_by UUID REFERENCES public.profiles(id),
    verified_at TIMESTAMPTZ,
    uploaded_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_order_documents_order FOREIGN KEY (organization_id, order_id)
        REFERENCES public.orders (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_order_documents_shipment FOREIGN KEY (organization_id, shipment_id)
        REFERENCES public.shipments (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_order_documents_org_order
    ON public.order_documents (organization_id, order_id, created_at DESC);

ALTER TABLE public.order_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view org order documents" ON public.order_documents;
CREATE POLICY "Members view org order documents"
    ON public.order_documents FOR SELECT TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Members insert org order documents" ON public.order_documents;
CREATE POLICY "Members insert org order documents"
    ON public.order_documents FOR INSERT TO authenticated
    WITH CHECK (organization_id IN (SELECT public.get_user_org_ids()) AND uploaded_by = auth.uid());

DROP POLICY IF EXISTS "Members update org order documents" ON public.order_documents;
CREATE POLICY "Members update org order documents"
    ON public.order_documents FOR UPDATE TO authenticated
    USING (organization_id IN (SELECT public.get_user_org_ids()));

DROP POLICY IF EXISTS "Managers/admins delete org order documents" ON public.order_documents;
CREATE POLICY "Managers/admins delete org order documents"
    ON public.order_documents FOR DELETE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids())
        AND (uploaded_by = auth.uid() OR public.has_org_role(organization_id, ARRAY['admin', 'manager']))
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.order_documents TO authenticated;

-- Private storage bucket for export documents (20MB limit, PDF/images only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'export-documents',
    'export-documents',
    FALSE,
    20971520,
    ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Tenant read export documents" ON storage.objects;
CREATE POLICY "Tenant read export documents"
    ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'export-documents'
        AND split_part(name, '/', 1) IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Tenant upload export documents" ON storage.objects;
CREATE POLICY "Tenant upload export documents"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'export-documents'
        AND split_part(name, '/', 1) IN (SELECT public.get_user_org_ids()::text)
    );

DROP POLICY IF EXISTS "Tenant delete export documents" ON storage.objects;
CREATE POLICY "Tenant delete export documents"
    ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id = 'export-documents'
        AND split_part(name, '/', 1) IN (SELECT public.get_user_org_ids()::text)
    );
