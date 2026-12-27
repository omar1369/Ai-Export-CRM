import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getQuotationById, listPriceLists } from "@/lib/services/quotations";
import { listKnowledgeItems } from "@/lib/services/knowledge";
import { getOrganizationSettings } from "@/lib/services/settings";
import { QuotationBuilderView } from "@/components/quotations/quotation-builder-view";

export default async function QuotationDetailPage({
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

  let quotation;
  try {
    quotation = await getQuotationById(orgId, id, {
      callerRole: authContext.role,
      callerPermissions: authContext.permissions,
    });
  } catch {
    notFound();
  }

  const [priceLists, approvedKnowledge, orgSettings] = await Promise.all([
    listPriceLists(orgId, authContext.role, authContext.permissions),
    listKnowledgeItems(orgId, { approvalStatus: "approved" }),
    getOrganizationSettings(orgId).catch(() => null),
  ]);

  return (
    <QuotationBuilderView
      initialQuotation={quotation}
      priceLists={priceLists}
      approvedKnowledge={approvedKnowledge}
      currentUserRole={authContext.role}
      currentUserPermissions={authContext.permissions}
      minGrossMarginPct={orgSettings?.minGrossMarginPct ?? null}
    />
  );
}
