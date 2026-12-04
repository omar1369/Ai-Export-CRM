import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  listContactConsents,
  listOutreachCampaigns,
} from "@/lib/services/outreach";
import { listKnowledgeItems } from "@/lib/services/knowledge";
import { OutreachWorkspaceView } from "@/components/outreach/outreach-workspace-view";

export default async function OutreachPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [campaigns, consents, knowledgeItems] = await Promise.all([
    listOutreachCampaigns(orgId),
    listContactConsents(orgId),
    listKnowledgeItems(orgId, { approvalStatus: "approved", visibility: "buyer_safe" }),
  ]);

  const buyerSafeKnowledge = knowledgeItems.map((k) => ({
    id: k.id,
    title: k.title,
    category: k.category,
  }));

  return (
    <OutreachWorkspaceView
      initialCampaigns={campaigns}
      initialConsents={consents}
      buyerSafeKnowledge={buyerSafeKnowledge}
    />
  );
}
