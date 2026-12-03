import * as React from "react";
import { constructMetadata } from "@/lib/metadata";
import { requireAuth } from "@/lib/auth/authorization";
import { getDashboardData } from "@/lib/services/dashboard";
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

  const dashboardData = await getDashboardData({
    organizationId: authContext.organization.id,
    userId: authContext.userId,
    role: authContext.role,
    timeZone: authContext.profile.timezone,
  });

  if (dashboardData.role === "employee") {
    return (
      <EmployeeDashboard
        data={dashboardData as EmployeeDashboardData}
        userName={authContext.profile.full_name}
      />
    );
  }

  return (
    <ManagerDashboard
      data={dashboardData as ManagerDashboardData}
      userName={authContext.profile.full_name}
      organizationName={authContext.organization.name}
    />
  );
}
