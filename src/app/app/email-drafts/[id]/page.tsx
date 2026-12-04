import { redirect, notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getEmailDraftById } from "@/lib/services/email-drafts";
import { getTenantIntegrationsOverview } from "@/lib/services/integrations";
import { EmailDraftEditorView } from "@/components/email-drafts/email-draft-editor-view";

interface EmailDraftPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: EmailDraftPageProps) {
  const { id } = await params;
  return {
    title: `Draft Editor | Dex AI`,
    description: `Email and WhatsApp draft editor and manual communication tracking for ${id}`,
  };
}

export default async function EmailDraftDetailPage({ params }: EmailDraftPageProps) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { id } = await params;
  try {
    const [draft, integrations] = await Promise.all([
      getEmailDraftById(authContext.organization.id, id),
      getTenantIntegrationsOverview(
        authContext.organization.id,
        authContext.userId
      ).catch(() => null),
    ]);
    const connectedGmailEmail =
      integrations?.connection?.provider === "gmail" &&
      integrations.connection.status === "connected"
        ? integrations.connection.accountEmail
        : null;

    return (
      <EmailDraftEditorView
        draft={draft}
        currentUserId={authContext.userId}
        currentUserRole={authContext.role}
        connectedGmailEmail={connectedGmailEmail}
      />
    );
  } catch {
    notFound();
  }
}
