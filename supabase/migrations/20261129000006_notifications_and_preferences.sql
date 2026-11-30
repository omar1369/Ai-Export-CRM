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
