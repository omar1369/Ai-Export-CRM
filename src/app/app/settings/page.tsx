import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  getUserProfileAndPreferences,
  getOrganizationSettings,
} from "@/lib/services/settings";
import {
  getPlatformSiteContent,
  isPlatformAdminEmail,
} from "@/lib/services/platform-content";
import { getTenantIntegrationsOverview } from "@/lib/services/integrations";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata = {
  title: "Workspace Settings | Dex AI",
  description: "User profile, organization configurations, regional timezones, and display preferences.",
};

export default async function SettingsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const [profile, orgSettings, integrations] = await Promise.all([
    getUserProfileAndPreferences(authContext.userId, authContext.email),
    getOrganizationSettings(authContext.organization.id),
    getTenantIntegrationsOverview(
      authContext.organization.id,
      authContext.userId
    ).catch(() => null),
  ]);
  const isPlatformAdmin = isPlatformAdminEmail(authContext.email);

  const platformContent = isPlatformAdmin
    ? {
        pricing: await getPlatformSiteContent("pricing"),
        privacy: await getPlatformSiteContent("privacy"),
        terms: await getPlatformSiteContent("terms"),
      }
    : undefined;

  return (
    <div className="container mx-auto px-4 py-6">
      <SettingsView
        initialProfile={profile}
        initialOrgSettings={orgSettings}
        currentUserRole={authContext.role}
        isPlatformAdmin={isPlatformAdmin}
        initialPlatformContent={platformContent}
        initialIntegrations={integrations}
      />
    </div>
  );
}
