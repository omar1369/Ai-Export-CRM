import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listMilestoneTemplates, listShipments } from "@/lib/services/shipments";
import { ShipmentsView } from "@/components/shipments/shipments-view";

export default async function ShipmentsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [shipments, templates] = await Promise.all([
    listShipments(orgId),
    listMilestoneTemplates(orgId),
  ]);

  return (
    <ShipmentsView
      initialShipments={shipments}
      initialTemplates={templates}
      currentUserRole={authContext.role}
      currentUserPermissions={authContext.permissions}
    />
  );
}
