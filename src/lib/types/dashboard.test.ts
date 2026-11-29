import { describe, it, expect } from "vitest";
import { EmployeeDashboardData, ManagerDashboardData } from "./dashboard";

describe("Dashboard Data Contracts", () => {
  it("enforces EmployeeDashboardData contract", () => {
    const employeeData: EmployeeDashboardData = {
      role: "employee",
      assignedClientsCount: 14,
      dueTodayFollowUpsCount: 3,
      overdueTasksCount: 1,
      activeOpportunitiesCount: 5,
      awaitingRepliesCount: 2,
      recentCaptures: [
        {
          id: "contact-1",
          fullName: "Heinrich Schmidt",
          companyName: "Schmidt Logistics",
          countryCode: "DE",
          status: "active",
          leadSource: "exhibition",
          createdAt: new Date().toISOString(),
        },
      ],
      upcomingTasks: [
        {
          id: "task-1",
          title: "Follow up regarding spaghetti quotation",
          dueAt: new Date().toISOString(),
          priority: "high",
          contactName: "Heinrich Schmidt",
          dealName: "Pasta FCL 2026",
          isOverdue: false,
        },
      ],
    };

    expect(employeeData.role).toBe("employee");
    expect(employeeData.assignedClientsCount).toBe(14);
    expect(employeeData.recentCaptures).toHaveLength(1);
    expect(employeeData.upcomingTasks[0].priority).toBe("high");
  });

  it("enforces ManagerDashboardData contract", () => {
    const managerData: ManagerDashboardData = {
      role: "manager",
      teamTotalContactsCount: 85,
      unassignedLeadsCount: 4,
      teamOverdueTasksCount: 2,
      activePipelineDealsCount: 12,
      pipelineTotalValue: 345000,
      currency: "USD",
      unassignedLeadsQueue: [
        {
          id: "lead-99",
          fullName: "Unassigned Lead",
          companyName: null,
          countryCode: "UAE",
          status: "new",
          leadSource: "exhibition",
          createdAt: new Date().toISOString(),
        },
      ],
      teamActivityRecent: [
        {
          id: "act-1",
          actorName: "Sarah Jenkins",
          action: "created_contact",
          entityType: "contact",
          entityName: "Bavaria Trade",
          occurredAt: new Date().toISOString(),
        },
      ],
    };

    expect(managerData.role).toBe("manager");
    expect(managerData.unassignedLeadsCount).toBe(4);
    expect(managerData.pipelineTotalValue).toBe(345000);
    expect(managerData.unassignedLeadsQueue).toHaveLength(1);
  });
});
