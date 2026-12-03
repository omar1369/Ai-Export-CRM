import { redirect } from "next/navigation";
import { constructMetadata } from "@/lib/metadata";
import { getAuthContext } from "@/lib/auth/authorization";
import { listKnowledgeItems } from "@/lib/services/knowledge";
import { KnowledgeLibraryView } from "@/components/knowledge/knowledge-library-view";

export const metadata = constructMetadata({
  title: "Approved Knowledge Library",
  description:
    "Organization-approved export product specifications, certifications, buyer materials, and communication templates.",
  path: "/app/knowledge",
  noIndex: true,
});

export default async function KnowledgeLibraryPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const items = await listKnowledgeItems(authContext.organization.id);

  return (
    <KnowledgeLibraryView
      initialItems={items}
      currentUserId={authContext.userId}
      currentUserRole={authContext.role}
    />
  );
}
