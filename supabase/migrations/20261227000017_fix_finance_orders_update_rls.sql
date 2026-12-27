-- Migration 17: Allow Finance role to update order payment summary status via RLS
-- Root cause found in Regina Simulation QA (REG-P10-T03):
-- When a Finance Officer confirmed payments totaling 100% of an order,
-- recomputeOrderPaymentSummary() executed UPDATE public.orders SET payment_summary_status = 'paid'
-- under the user-scoped session, which PostgreSQL RLS silently blocked because 'finance' was
-- missing from the UPDATE policy role list.

DROP POLICY IF EXISTS "Owners or managers/admins update orders" ON public.orders;
CREATE POLICY "Owners or managers/admins/finance update orders"
    ON public.orders FOR UPDATE TO authenticated
    USING (
        organization_id IN (SELECT public.get_user_org_ids()) AND (
            owner_user_id = auth.uid()
            OR created_by = auth.uid()
            OR public.has_org_role(organization_id, ARRAY['admin', 'manager', 'finance'])
        )
    );
