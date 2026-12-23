import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listCompanies } from "@/lib/services/companies";
import { listContacts } from "@/lib/services/contacts";
import { BuyersWorkspaceView } from "@/components/buyers/buyers-workspace-view";

export const metadata = {
  title: "Buyers",
  description: "Buyer companies and contacts directory.",
};

export default async function BuyersPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [companiesRes, contactsRes] = await Promise.all([
    listCompanies(orgId, { page: 1, limit: 100 }).catch(() => ({ companies: [] })),
    listContacts(orgId, { page: 1, limit: 100 }).catch(() => ({ contacts: [] })),
  ]);

  return (
    <BuyersWorkspaceView
      companies={companiesRes.companies}
      contacts={contactsRes.contacts}
    />
  );
}
