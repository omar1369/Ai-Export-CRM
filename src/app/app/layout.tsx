import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getUserOrganizations } from "@/lib/services/organization";
import { CrmSidebar } from "@/components/layout/crm-sidebar";
import { CrmTopbar } from "@/components/layout/crm-topbar";
import { CrmMobileNav } from "@/components/layout/crm-mobile-nav";

// Enforce dynamic rendering for all authenticated CRM views to prevent edge caching across tenants
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CrmLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const authContext = await getAuthContext();

  if (!authContext) {
    redirect("/login?returnTo=/app");
  }

  const userOrganizations = await getUserOrganizations(authContext.userId);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas">
      {/* Accessible Skip to Content Link for Keyboard Navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar (Collapsible) */}
      <CrmSidebar
        role={authContext.role}
        userFullName={authContext.profile.full_name}
        organizationName={authContext.organization.name}
      />

      {/* Main App Container */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top App Bar */}
        <CrmTopbar
          userFullName={authContext.profile.full_name}
          email={authContext.email}
          role={authContext.role}
          currentOrgId={authContext.organization.id}
          currentOrgName={authContext.organization.name}
          organizations={userOrganizations}
        />

        {/* Scrollable Content Area */}
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-4 md:p-6 pb-20 md:pb-6 focus:outline-none">
          <div className="container max-w-7xl mx-auto">{children}</div>
        </main>

        {/* Mobile Persistent Bottom Navigation */}
        <CrmMobileNav />
      </div>
    </div>
  );
}
