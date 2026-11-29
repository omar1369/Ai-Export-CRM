import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listEmailDrafts } from "@/lib/services/email-drafts";
import { EmailDraftsListView } from "@/components/email-drafts/email-drafts-list-view";
import { Mail } from "lucide-react";

export const metadata = {
  title: "Email Drafts | AI Export CRM",
  description: "Grounded B2B follow-up email drafts and manual communication tracking",
};

export default async function EmailDraftsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { drafts, total, totalPages, currentPage } = await listEmailDrafts(
    authContext.organization.id,
    { limit: 25 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Mail className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-text-primary">
              Email Follow-Up Drafts
            </h1>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Grounded follow-up messages generated strictly from verified meeting facts, with version control and manual tracking.
          </p>
        </div>
      </div>

      <EmailDraftsListView
        initialDrafts={drafts}
        total={total}
        totalPages={totalPages}
        currentPage={currentPage}
      />
    </div>
  );
}
