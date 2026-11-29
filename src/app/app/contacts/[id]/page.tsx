import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getContactById } from "@/lib/services/contacts";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ContactProfileView } from "@/components/contacts/contact-profile-view";

interface ContactPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ContactPageProps): Promise<Metadata> {
  const { id } = await params;
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return { title: "Contact Profile | AI Export CRM" };
  }

  const contact = await getContactById(authContext.organization.id, id);
  return {
    title: contact ? `${contact.fullName} | AI Export CRM` : "Contact Profile | AI Export CRM",
  };
}

export default async function ContactDetailPage({ params }: ContactPageProps) {
  const { id } = await params;
  const authContext = await getAuthContext();

  if (!authContext || !authContext.organization) {
    notFound();
  }

  const contact = await getContactById(authContext.organization.id, id);
  if (!contact) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Contacts", href: "/app/contacts" },
          { label: contact.fullName },
        ]}
      />

      <ContactProfileView
        contact={contact}
        currentUserId={authContext.userId}
        userRole={authContext.role}
      />
    </div>
  );
}
