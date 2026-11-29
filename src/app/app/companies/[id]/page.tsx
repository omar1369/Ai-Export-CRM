import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getCompanyById } from "@/lib/services/companies";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CompanyProfileView } from "@/components/companies/company-profile-view";

interface CompanyPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: CompanyPageProps): Promise<Metadata> {
  const { id } = await params;
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return { title: "Company Profile | AI Export CRM" };
  }

  const company = await getCompanyById(authContext.organization.id, id);
  return {
    title: company ? `${company.name} | AI Export CRM` : "Company Profile | AI Export CRM",
  };
}

export default async function CompanyDetailPage({ params }: CompanyPageProps) {
  const { id } = await params;
  const authContext = await getAuthContext();

  if (!authContext || !authContext.organization) {
    notFound();
  }

  const company = await getCompanyById(authContext.organization.id, id);
  if (!company) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Companies", href: "/app/companies" },
          { label: company.name },
        ]}
      />

      <CompanyProfileView company={company} />
    </div>
  );
}
