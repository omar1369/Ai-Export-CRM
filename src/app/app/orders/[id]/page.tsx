import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getOrderById } from "@/lib/services/orders";
import { listMilestoneTemplates, listShipments } from "@/lib/services/shipments";
import { listOrderDocuments } from "@/lib/services/export-documents";
import { OrderDetailView } from "@/components/orders/order-detail-view";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { id } = await params;
  const orgId = authContext.organization.id;

  let order;
  try {
    order = await getOrderById(orgId, id, {
      callerRole: authContext.role,
      callerPermissions: authContext.permissions,
    });
  } catch {
    notFound();
  }

  const [shipments, templates, documents] = await Promise.all([
    listShipments(orgId, { orderId: id }),
    listMilestoneTemplates(orgId),
    listOrderDocuments(orgId, id).catch(() => []),
  ]);

  return (
    <OrderDetailView
      initialOrder={order}
      initialShipments={shipments}
      initialDocuments={documents}
      templates={templates}
      currentUserRole={authContext.role}
      currentUserPermissions={authContext.permissions}
    />
  );
}
