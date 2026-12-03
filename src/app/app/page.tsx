import * as React from "react";
import { constructMetadata } from "@/lib/metadata";
import { requireAuth } from "@/lib/auth/authorization";
import { getDashboardData } from "@/lib/services/dashboard";
import { getExecutiveOversight } from "@/lib/services/oversight";
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard";
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard";
import { EmployeeDashboardData, ManagerDashboardData } from "@/lib/types/dashboard";

export const metadata = constructMetadata({
  title: "Workspace Dashboard",
  description: "Operational export desk and team sales overview.",
  path: "/app",
  noIndex: true,
});

export default async function DashboardPage() {
  const authContext = await requireAuth();

  const [dashboardData, oversight] = await Promise.all([
    getDashboardData({
      organizationId: authContext.organization.id,
      userId: authContext.userId,
      role: authContext.role,
      timeZone: authContext.profile.timezone,
    }),
    getExecutiveOversight({
      organizationId: authContext.organization.id,
      userId: authContext.userId,
      role: authContext.role,
      permissions: authContext.permissions,
    }),
  ]);

  if (dashboardData.role === "employee") {
    return (
      <EmployeeDashboard
        data={dashboardData as EmployeeDashboardData}
        userName={authContext.profile.full_name}
        oversight={oversight}
      />
    );
  }

  return (
    <ManagerDashboard
      data={dashboardData as ManagerDashboardData}
      userName={authContext.profile.full_name}
      organizationName={authContext.organization.name}
      oversight={oversight}
    />
  );
}
