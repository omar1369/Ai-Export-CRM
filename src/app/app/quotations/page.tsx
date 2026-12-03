import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listPriceLists, listQuotations } from "@/lib/services/quotations";
import { listDeals } from "@/lib/services/deals";
import { QuotationsListView } from "@/components/quotations/quotations-list-view";

export default async function QuotationsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [quotations, priceLists, dealsResult] = await Promise.all([
    listQuotations(orgId),
    listPriceLists(orgId, authContext.role, authContext.permissions),
    listDeals(orgId, { limit: 100 }),
  ]);

  return (
    <QuotationsListView
      initialQuotations={quotations}
      initialPriceLists={priceLists}
      deals={dealsResult.deals}
      currentUserRole={authContext.role}
      currentUserPermissions={authContext.permissions}
    />
  );
}
