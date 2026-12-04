import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getDealById } from "@/lib/services/deals";
import { getBuyerBriefByDealId } from "@/lib/services/buyer-briefs";
import { listKnowledgeItems } from "@/lib/services/knowledge";
import { listSampleRequests } from "@/lib/services/samples";
import { listQuotations } from "@/lib/services/quotations";
import { listArtworks } from "@/lib/services/artworks";
import { listOrders } from "@/lib/services/orders";
import { listPortalLinksForDeal } from "@/lib/services/portal";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DealDetailView } from "@/components/deals/deal-detail-view";

interface DealPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: DealPageProps): Promise<Metadata> {
  const { id } = await params;
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return { title: "Deal Details | Dex AI" };
  }

  try {
    const deal = await getDealById(authContext.organization.id, id);
    return {
      title: deal ? `${deal.name} | Pipeline | Dex AI` : "Deal Details | Dex AI",
    };
  } catch {
    return { title: "Deal Details | Dex AI" };
  }
}

export default async function DealDetailPage({ params }: DealPageProps) {
  const { id } = await params;
  const authContext = await getAuthContext();

  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  try {
    const [
      deal,
      brief,
      knowledgeItems,
      dealSamples,
      dealQuotations,
      dealArtworks,
      dealOrders,
      dealPortalLinks,
    ] = await Promise.all([
      getDealById(authContext.organization.id, id),
      getBuyerBriefByDealId(authContext.organization.id, id).catch(() => null),
      listKnowledgeItems(authContext.organization.id, {
        approvalStatus: "approved",
      }).catch(() => []),
      listSampleRequests(authContext.organization.id, { dealId: id }).catch(() => []),
      listQuotations(authContext.organization.id, { dealId: id }).catch(() => []),
      listArtworks(authContext.organization.id, { dealId: id }).catch(() => []),
      listOrders(authContext.organization.id, { dealId: id }).catch(() => []),
      listPortalLinksForDeal(authContext.organization.id, id).catch(() => []),
    ]);

    const approvedProducts = knowledgeItems
      .filter((k) => !k.isExpired && (k.category === "product_spec" || k.category === "buyer_material"))
      .map((k) => ({
        id: k.id,
        title: k.title,
        skuCode: k.skuCode,
        content: k.content,
      }));

    return (
      <div className="container mx-auto px-4 py-6 space-y-6">
        <Breadcrumb
          items={[
            { label: "Workspace", href: "/app" },
            { label: "Sales Pipeline", href: "/app/pipeline" },
            { label: deal.name },
          ]}
        />

        <DealDetailView
          deal={deal}
          initialBrief={brief}
          initialSamples={dealSamples}
          initialQuotations={dealQuotations}
          initialArtworks={dealArtworks}
          initialOrders={dealOrders}
          initialPortalLinks={dealPortalLinks}
          approvedProducts={approvedProducts}
          currentUserId={authContext.userId}
          currentUserRole={authContext.role}
        />
      </div>
    );
  } catch {
    notFound();
  }
}
