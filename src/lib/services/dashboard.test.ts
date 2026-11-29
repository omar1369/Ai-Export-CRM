import { describe, it, expect, vi } from "vitest";
import { getDashboardData } from "./dashboard";

// Mock Supabase Server Client
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn(() => {
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              is: vi.fn(() => ({
                order: vi.fn(() => ({
                  limit: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
                })),
              })),
              lt: vi.fn(() => ({
                neq: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
              })),
              gte: vi.fn(() => ({
                lte: vi.fn(() => ({
                  neq: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
                })),
              })),
              neq: vi.fn(() => ({
                order: vi.fn(() => ({
                  limit: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
                })),
              })),
              not: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
            })),
            is: vi.fn(() => ({
              is: vi.fn(() => ({
                order: vi.fn(() => ({
                  limit: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
                })),
              })),
              order: vi.fn(() => ({
                limit: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
              })),
            })),
            lt: vi.fn(() => ({
              neq: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
            })),
            not: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
            order: vi.fn(() => ({
              limit: vi.fn(() => Promise.resolve({ data: [], count: 0 })),
            })),
          })),
        })),
      };
    }),
  })),
}));

describe("Dashboard Data Service & Authorization Contracts", () => {
  const organizationId = "org-1111-2222";
  const employeeUserId = "user-emp-001";
  const managerUserId = "user-mgr-002";

  it("returns EmployeeDashboardData structure for employee role with zero synthetic KPIs", async () => {
    const data = await getDashboardData({
      organizationId,
      userId: employeeUserId,
      role: "employee",
    });

    expect(data.role).toBe("employee");
    if (data.role === "employee") {
      expect(data.assignedClientsCount).toBe(0);
      expect(data.dueTodayFollowUpsCount).toBe(0);
      expect(data.overdueTasksCount).toBe(0);
      expect(data.activeOpportunitiesCount).toBe(0);
      expect(data.awaitingRepliesCount).toBe(0);
      expect(data.recentCaptures).toEqual([]);
      expect(data.upcomingTasks).toEqual([]);
    }
  });

  it("returns ManagerDashboardData structure for manager role with team-level oversight fields", async () => {
    const data = await getDashboardData({
      organizationId,
      userId: managerUserId,
      role: "manager",
    });

    expect(data.role).toBe("manager");
    if (data.role === "manager") {
      expect(data.teamTotalContactsCount).toBe(0);
      expect(data.unassignedLeadsCount).toBe(0);
      expect(data.teamOverdueTasksCount).toBe(0);
      expect(data.activePipelineDealsCount).toBe(0);
      expect(data.pipelineTotalValue).toBeNull();
      expect(data.currency).toBe("USD");
      expect(data.unassignedLeadsQueue).toEqual([]);
      expect(data.teamActivityRecent).toEqual([]);
    }
  });

  it("returns ManagerDashboardData structure for admin role", async () => {
    const data = await getDashboardData({
      organizationId,
      userId: managerUserId,
      role: "admin",
    });

    expect(data.role).toBe("manager");
    if (data.role === "manager") {
      expect(data.teamTotalContactsCount).toBeDefined();
      expect(data.unassignedLeadsCount).toBeDefined();
    }
  });
});
