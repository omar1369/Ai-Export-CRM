import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getInteractionById } from "@/lib/services/interactions";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { InteractionDetailView } from "@/components/interactions/interaction-detail-view";

interface InteractionPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: InteractionPageProps): Promise<Metadata> {
  const { id } = await params;
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return { title: "Interaction Detail | AI Export CRM" };
  }

  const interaction = await getInteractionById(authContext.organization.id, id);
  return {
    title: interaction
      ? `Meeting with ${interaction.contactName || "Client"} | AI Export CRM`
      : "Interaction Detail | AI Export CRM",
  };
}

export default async function InteractionDetailPage({ params }: InteractionPageProps) {
  const { id } = await params;
  const authContext = await getAuthContext();

  if (!authContext || !authContext.organization) {
    notFound();
  }

  const interaction = await getInteractionById(authContext.organization.id, id);
  if (!interaction) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Interactions", href: "/app/interactions" },
          { label: `Meeting with ${interaction.contactName || "Client"}` },
        ]}
      />

      <InteractionDetailView interaction={interaction} />
    </div>
  );
}
