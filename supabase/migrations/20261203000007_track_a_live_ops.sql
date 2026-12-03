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
