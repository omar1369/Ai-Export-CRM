import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listTeamMembers, listPendingInvitations, PendingInvitationItem } from "@/lib/services/team";
import { TeamDirectoryView } from "@/components/team/team-directory-view";

export const metadata = {
  title: "Team & Seats | AI Export CRM",
  description: "Organization team directory, seat allocation, and administrative role management.",
};

export default async function TeamPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const members = await listTeamMembers(authContext.organization.id);
  let invitations: PendingInvitationItem[] = [];

  if (authContext.role === "admin") {
    try {
      invitations = await listPendingInvitations(authContext.organization.id, "admin");
    } catch {
      invitations = [];
    }
  }

  return (
    <div className="container mx-auto px-4 py-6">
      <TeamDirectoryView
        initialMembers={members}
        initialInvitations={invitations}
        currentUserId={authContext.userId}
        currentUserRole={authContext.role}
        organizationName={authContext.organization.name}
      />
    </div>
  );
}
