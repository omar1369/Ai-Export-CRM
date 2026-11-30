import { describe, it, expect, vi, beforeEach } from "vitest";
import { updateMemberRole, removeTeamMember, inviteTeamMember } from "@/lib/services/team";
import { canEditContact, canDeleteContact, canManageMembers } from "@/lib/auth/authorization";
import { createAdminClient } from "@/lib/supabase/admin";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(),
}));

describe("Phase 10 Security: Role Escalation & Authorization Boundaries", () => {
  const orgId = "org-alpha-1111-1111-1111-111111111111";
  const adminUser = "user-admin-1111-1111-1111-111111111111";
  const managerUser = "user-manager-2222-2222-2222-222222222222";
  const employeeUser = "user-emp-3333-3333-3333-333333333333";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Contact Permissions (Option B Model)", () => {
    it("allows employee to edit only contacts assigned to them", () => {
      // Assigned to employee
      expect(
        canEditContact({
          assignedToUserId: employeeUser,
          callerUserId: employeeUser,
          callerRole: "employee",
        })
      ).toBe(true);

      // Assigned to someone else
      expect(
        canEditContact({
          assignedToUserId: managerUser,
          callerUserId: employeeUser,
          callerRole: "employee",
        })
      ).toBe(false);

      // Unassigned contact
      expect(
        canEditContact({
          assignedToUserId: null,
          callerUserId: employeeUser,
          callerRole: "employee",
        })
      ).toBe(false);
    });

    it("allows manager and admin to edit any contact in the organization", () => {
      expect(
        canEditContact({
          assignedToUserId: employeeUser,
          callerUserId: managerUser,
          callerRole: "manager",
        })
      ).toBe(true);

      expect(
        canEditContact({
          assignedToUserId: null,
          callerUserId: adminUser,
          callerRole: "admin",
        })
      ).toBe(true);
    });

    it("denies employee from deleting or archiving contacts", () => {
      expect(canDeleteContact("employee")).toBe(false);
      expect(canDeleteContact("manager")).toBe(true);
      expect(canDeleteContact("admin")).toBe(true);
    });
  });

  describe("Member Management & Role Escalation Defense", () => {
    it("denies employee and manager from managing members", () => {
      expect(canManageMembers("employee")).toBe(false);
      expect(canManageMembers("manager")).toBe(false);
      expect(canManageMembers("admin")).toBe(true);
    });

    it("prevents employee from inviting new members", async () => {
      await expect(
        inviteTeamMember(orgId, employeeUser, "employee", {
          email: "new@tradecorp.com",
          role: "employee",
        })
      ).rejects.toThrow(/Only administrators can invite new members/i);
    });

    it("prevents manager from inviting new members", async () => {
      await expect(
        inviteTeamMember(orgId, managerUser, "manager", {
          email: "new@tradecorp.com",
          role: "manager",
        })
      ).rejects.toThrow(/Only administrators can invite new members/i);
    });

    it("prevents employee from updating any member's role", async () => {
      await expect(
        updateMemberRole(orgId, employeeUser, "employee", "mem-1", "admin")
      ).rejects.toThrow(/Only administrators can change member roles/i);
    });

    it("prevents manager from elevating an employee to admin", async () => {
      await expect(
        updateMemberRole(orgId, managerUser, "manager", "mem-1", "admin")
      ).rejects.toThrow(/Only administrators can change member roles/i);
    });

    it("prevents removing the last remaining administrator (lockout protection)", async () => {
      const mockAdminClient = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === "memberships") {
            return {
              select: vi.fn().mockImplementation((cols: string, opts?: { count?: string }) => {
                if (opts?.count === "exact") {
                  return {
                    eq: vi.fn().mockReturnValue({
                      eq: vi.fn().mockReturnValue({
                        eq: vi.fn().mockResolvedValue({ count: 1, error: null }),
                      }),
                    }),
                  };
                }
                return {
                  eq: vi.fn().mockReturnValue({
                    eq: vi.fn().mockReturnValue({
                      single: vi.fn().mockResolvedValue({
                        data: { id: "mem-admin", user_id: adminUser, role: "admin", status: "active" },
                        error: null,
                      }),
                    }),
                  }),
                };
              }),
            };
          }
          return {};
        }),
      };
      (createAdminClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockAdminClient);

      await expect(
        removeTeamMember(orgId, adminUser, "admin", "mem-admin")
      ).rejects.toThrow(/Cannot remove the last active administrator/i);
    });
  });
});
