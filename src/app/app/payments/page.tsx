import { redirect } from "next/navigation";
import { getAuthContext, canConfirmPayments } from "@/lib/auth/authorization";
import { listPaymentLedger } from "@/lib/services/payments";
import { listOrders } from "@/lib/services/orders";
import { PaymentsLedgerView } from "@/components/payments/payments-ledger-view";

export default async function PaymentsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  if (!canConfirmPayments(authContext.role, authContext.permissions)) {
    redirect("/app");
  }

  const orgId = authContext.organization.id;
  const [ledger, orders] = await Promise.all([
    listPaymentLedger(orgId),
    listOrders(orgId),
  ]);

  return (
    <PaymentsLedgerView
      initialCurrencies={ledger.currencySummaries}
      initialInstalments={ledger.instalments}
      orders={orders}
      currentUserRole={authContext.role}
      currentUserPermissions={authContext.permissions}
    />
  );
}
