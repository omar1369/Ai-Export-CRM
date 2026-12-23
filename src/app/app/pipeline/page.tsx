import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getPipelineBoard } from "@/lib/services/deals";
import { listCompanies } from "@/lib/services/companies";
import { listContacts } from "@/lib/services/contacts";
import { PipelineBoardView } from "@/components/pipeline/pipeline-board-view";

export const metadata = {
  title: "Sales Pipeline",
  description: "Visual 7-stage sales funnel for export deals and commercial negotiations.",
};

export default async function PipelinePage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const isManagerOrAdmin = authContext.role === "admin" || authContext.role === "manager";
  const [board, companiesRes, contactsRes] = await Promise.all([
    getPipelineBoard(authContext.organization.id),
    listCompanies(authContext.organization.id, { page: 1, limit: 100 }).catch(() => ({
      companies: [],
    })),
    listContacts(authContext.organization.id, { page: 1, limit: 100 }).catch(() => ({
      contacts: [],
    })),
  ]);

  const companyOptions = companiesRes.companies.map((c) => ({
    id: c.id,
    name: c.name,
  }));

  const contactOptions = contactsRes.contacts.map((c) => ({
    id: c.id,
    fullName: c.fullName,
    companyId: c.companyId,
    companyName: c.companyName,
  }));

  return (
    <div className="container mx-auto px-4 py-6">
      <PipelineBoardView
        initialBoard={board}
        currentUserId={authContext.userId}
        isManagerOrAdmin={isManagerOrAdmin}
        companyOptions={companyOptions}
        contactOptions={contactOptions}
      />
    </div>
  );
}
