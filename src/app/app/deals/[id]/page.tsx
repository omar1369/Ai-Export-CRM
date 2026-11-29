import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getDealById } from "@/lib/services/deals";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DealDetailView } from "@/components/deals/deal-detail-view";

interface DealPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: DealPageProps): Promise<Metadata> {
  const { id } = await params;
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return { title: "Deal Details | AI Export CRM" };
  }

  try {
    const deal = await getDealById(authContext.organization.id, id);
    return {
      title: deal ? `${deal.name} | Sales Pipeline | AI Export CRM` : "Deal Details | AI Export CRM",
    };
  } catch {
    return { title: "Deal Details | AI Export CRM" };
  }
}

export default async function DealDetailPage({ params }: DealPageProps) {
  const { id } = await params;
  const authContext = await getAuthContext();

  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  try {
    const deal = await getDealById(authContext.organization.id, id);
    return (
      <div className="container mx-auto px-4 py-6 space-y-6">
        <Breadcrumb
          items={[
            { label: "Workspace", href: "/app/dashboard" },
            { label: "Sales Pipeline", href: "/app/pipeline" },
            { label: deal.name },
          ]}
        />

        <DealDetailView
          deal={deal}
          currentUserId={authContext.userId}
          currentUserRole={authContext.role}
        />
      </div>
    );
  } catch {
    notFound();
  }
}
