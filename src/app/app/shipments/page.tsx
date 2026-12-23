import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listOrders } from "@/lib/services/orders";
import { listMilestoneTemplates, listShipments } from "@/lib/services/shipments";
import { OrdersAndShipmentsPanel } from "@/components/shipments/orders-and-shipments-panel";
import { ShipmentsView } from "@/components/shipments/shipments-view";

export const metadata = {
  title: "Shipments",
  description: "Export orders and linked shipment tracking milestones.",
};

export default async function ShipmentsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [orders, shipments, templates] = await Promise.all([
    listOrders(orgId).catch(() => []),
    listShipments(orgId),
    listMilestoneTemplates(orgId),
  ]);

  return (
    <div className="space-y-6">
      <OrdersAndShipmentsPanel orders={orders} shipments={shipments} />
      <ShipmentsView
        initialShipments={shipments}
        initialTemplates={templates}
        currentUserRole={authContext.role}
        currentUserPermissions={authContext.permissions}
      />
    </div>
  );
}
