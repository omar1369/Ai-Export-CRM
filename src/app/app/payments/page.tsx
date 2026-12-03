import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listPaymentLedger } from "@/lib/services/payments";
import { listOrders } from "@/lib/services/orders";
import { PaymentsLedgerView } from "@/components/payments/payments-ledger-view";

export default async function PaymentsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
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
