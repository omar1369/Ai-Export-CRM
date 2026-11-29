import { Metadata } from "next";
import { getAuthContext } from "@/lib/auth/authorization";
import { listCompanies } from "@/lib/services/companies";
import { PageHeader } from "@/components/ui/page-header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CompaniesListView } from "@/components/companies/companies-list-view";

export const metadata: Metadata = {
  title: "Company Accounts | AI Export CRM",
  description: "Directory of international buyers, distributors, and trading accounts.",
};

export default async function CompaniesPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return null;
  }

  const { companies, total, totalPages, page } = await listCompanies(
    authContext.organization.id,
    { page: 1, limit: 25 }
  );

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Companies" },
        ]}
      />

      <PageHeader
        title="Buyer & Distributor Accounts"
        description="Search across corporate buyer accounts, foreign distributors, and linked commercial contacts."
      />

      <CompaniesListView
        initialCompanies={companies}
        total={total}
        totalPages={totalPages}
        currentPage={page}
      />
    </div>
  );
}
