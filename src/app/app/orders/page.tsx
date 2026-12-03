import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listOrders } from "@/lib/services/orders";
import { listDeals } from "@/lib/services/deals";
import { OrdersListView } from "@/components/orders/orders-list-view";

export default async function OrdersPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [orders, dealsResult] = await Promise.all([
    listOrders(orgId),
    listDeals(orgId, { limit: 100 }),
  ]);

  return <OrdersListView initialOrders={orders} deals={dealsResult.deals} />;
}
