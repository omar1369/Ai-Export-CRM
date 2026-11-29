import { Metadata } from "next";
import { getAuthContext } from "@/lib/auth/authorization";
import { listContacts } from "@/lib/services/contacts";
import { PageHeader } from "@/components/ui/page-header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ContactsListView } from "@/components/contacts/contacts-list-view";

export const metadata: Metadata = {
  title: "Contacts Directory | AI Export CRM",
  description: "Search and manage buyer contacts, exhibition leads, and relationship records.",
};

export default async function ContactsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return null;
  }

  const { contacts, total, totalPages, page } = await listContacts(
    authContext.organization.id,
    { page: 1, limit: 25 }
  );

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Contacts" },
        ]}
      />

      <PageHeader
        title="Contacts Directory"
        description="Search across all organization buyer contacts, exhibition leads, and account relationships."
      />

      <ContactsListView
        initialContacts={contacts}
        total={total}
        totalPages={totalPages}
        currentPage={page}
        currentUserId={authContext.userId}
        userRole={authContext.role}
      />
    </div>
  );
}
