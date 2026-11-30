import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  getUserProfileAndPreferences,
  getOrganizationSettings,
} from "@/lib/services/settings";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata = {
  title: "Workspace Settings | AI Export CRM",
  description: "User profile, organization configurations, regional timezones, and display preferences.",
};

export default async function SettingsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const profile = await getUserProfileAndPreferences(
    authContext.userId,
    authContext.email
  );
  const orgSettings = await getOrganizationSettings(authContext.organization.id);

  return (
    <div className="container mx-auto px-4 py-6">
      <SettingsView
        initialProfile={profile}
        initialOrgSettings={orgSettings}
        currentUserRole={authContext.role}
      />
    </div>
  );
}
