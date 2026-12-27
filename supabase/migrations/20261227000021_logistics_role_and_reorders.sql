-- Migration 21: Dedicated 'logistics' role & buyer reorder buying-cycle column
-- Allows organizations to separate Logistics Officers (shipments & export docs only;
-- zero internal cost, approval, or payment confirmation access) and configure buyer reorder cycles.

-- 1. Extend memberships.role CHECK constraint to include 'logistics'
DO $$
DECLARE
    cname TEXT;
BEGIN
    SELECT con.conname INTO cname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'memberships'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%role%';

    IF cname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.memberships DROP CONSTRAINT %I', cname);
    END IF;
END $$;

ALTER TABLE public.memberships
    ADD CONSTRAINT memberships_role_check
    CHECK (role IN ('admin', 'manager', 'employee', 'finance', 'logistics'));

-- 2. Extend invitations.role CHECK constraint to include 'logistics'
DO $$
DECLARE
    cname TEXT;
BEGIN
    SELECT con.conname INTO cname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'invitations'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%role%';

    IF cname IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.invitations DROP CONSTRAINT %I', cname);
    END IF;
END $$;

ALTER TABLE public.invitations
    ADD CONSTRAINT invitations_role_check
    CHECK (role IN ('admin', 'manager', 'employee', 'finance', 'logistics'));

-- 3. Allow 'logistics' role to update order fulfillment/dispatch fields (alongside admin/manager/finance)
DROP POLICY IF EXISTS "Owners or managers/admins/finance update orders" ON public.orders;
DROP POLICY IF EXISTS "Owners or managers/admins update orders" ON public.orders;
CREATE POLICY "Owners or authorized roles update orders"
    ON public.orders FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid()
            OR created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager', 'finance', 'logistics'])
        )
    );

-- 4. Optional buyer reorder cadence (days) on external_companies (NULL = infer from 2+ orders)
ALTER TABLE public.external_companies
    ADD COLUMN IF NOT EXISTS reorder_cycle_days INTEGER
    CHECK (reorder_cycle_days IS NULL OR (reorder_cycle_days >= 7 AND reorder_cycle_days <= 365));

COMMENT ON COLUMN public.external_companies.reorder_cycle_days IS
    'Optional expected days between repeat orders (e.g., 30 for monthly).';
