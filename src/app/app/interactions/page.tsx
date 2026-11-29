import { Metadata } from "next";
import { getAuthContext } from "@/lib/auth/authorization";
import { listInteractions } from "@/lib/services/interactions";
import { PageHeader } from "@/components/ui/page-header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { InteractionsListView } from "@/components/interactions/interactions-list-view";

export const metadata: Metadata = {
  title: "Meeting & Interaction Log | AI Export CRM",
  description: "Chronological log of exhibition discussions, meetings, and client discussions.",
};

export default async function InteractionsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return null;
  }

  const { interactions, total, totalPages, page } = await listInteractions(
    authContext.organization.id,
    { page: 1, limit: 25 }
  );

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Interactions" },
        ]}
      />

      <PageHeader
        title="Meetings & Interaction Log"
        description="Preserved raw meeting evidence, discussion notes, and extracted export requirements."
      />

      <InteractionsListView
        initialInteractions={interactions}
        total={total}
        totalPages={totalPages}
        currentPage={page}
      />
    </div>
  );
}
