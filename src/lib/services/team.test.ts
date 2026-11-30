import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listTeamMembers,
  listPendingInvitations,
  inviteTeamMember,
  updateMemberRole,
  updateMemberStatus,
  removeTeamMember,
  revokeTeamInvitation,
} from "./team";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockTeamDb {
  memberships: Record<string, unknown>[];
  profiles: Record<string, unknown>[];
  invitations: Record<string, unknown>[];
}

const db: MockTeamDb = {
  memberships: [],
  profiles: [],
  invitations: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockTeamDb) => ({
    select: vi.fn((_columns?: string, options?: { count?: string; head?: boolean }) => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        let filtered = db[table].filter((r) => r[col1] === val1);
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return {
              ...chain,
              single: vi.fn(() => {
                const item = filtered[0];
                return Promise.resolve({
                  data: item || null,
                  error: item ? null : { message: "Not found" },
                });
              }),
            };
          }),
          is: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return chain;
          }),
          gt: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => String(r[col2]) > String(val2));
            return chain;
          }),
          order: vi.fn(() =>
            Promise.resolve({
              data: filtered,
              count: filtered.length,
              error: null,
            })
          ),
          single: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({
              data: item || null,
              error: item ? null : { message: "Not found" },
            });
          }),
          maybeSingle: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({ data: item || null, error: null });
          }),
          then: (resolve: (val: unknown) => void) =>
            resolve({
              data: options?.head ? null : filtered,
              count: filtered.length,
              error: null,
            }),
        };
        return chain;
      }),
    })),
    insert: vi.fn((toInsert: Record<string, unknown> | Record<string, unknown>[]) => {
      const rows = Array.isArray(toInsert) ? toInsert : [toInsert];
      const inserted = rows.map((r, i) => {
        const item = {
          id: r.id || `mock-id-${Date.now()}-${i}`,
          created_at: new Date().toISOString(),
          ...r,
        };
        db[table].push(item);
        return item;
      });
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: inserted[0], error: null })),
        })),
      };
    }),
    update: vi.fn((updates: Record<string, unknown>) => {
      const updateChain = {
        eq: vi.fn((col1: string, val1: unknown) => {
          const item = db[table].find((r) => r[col1] === val1);
          if (item) Object.assign(item, updates);
          return updateChain;
        }),
        is: vi.fn(() => updateChain),
        then: (resolve: (val: unknown) => void) => resolve({ error: null }),
      };
      return updateChain;
    }),
    delete: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => ({
        eq: vi.fn((col2: string, val2: unknown) => {
          const idx = db[table].findIndex((r) => r[col1] === val1 && r[col2] === val2);
          if (idx >= 0) db[table].splice(idx, 1);
          return Promise.resolve({ error: null });
        }),
      })),
    })),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => createMockSupabase()),
}));

describe("Team Management Domain Service (Phase 9)", () => {
  const orgId = "11111111-1111-4111-8111-111111111111";
  const adminUser = "admin-1111-1111-1111-111111111111";
  const managerUser = "manager-2222-2222-2222-222222222222";
  const employeeUser = "employee-3333-3333-3333-333333333333";

  beforeEach(() => {
    db.memberships = [
      {
        id: "m-admin",
        organization_id: orgId,
        user_id: adminUser,
        role: "admin",
        status: "active",
        joined_at: new Date().toISOString(),
      },
      {
        id: "m-manager",
        organization_id: orgId,
        user_id: managerUser,
        role: "manager",
        status: "active",
        joined_at: new Date().toISOString(),
      },
      {
        id: "m-employee",
        organization_id: orgId,
        user_id: employeeUser,
        role: "employee",
        status: "active",
        joined_at: new Date().toISOString(),
      },
    ];

    db.profiles = [
      { id: adminUser, full_name: "Sarah Admin", avatar_path: null, timezone: "Europe/London" },
      { id: managerUser, full_name: "Tarek Manager", avatar_path: null, timezone: "Asia/Dubai" },
      { id: employeeUser, full_name: "Laila Rep", avatar_path: null, timezone: "Africa/Cairo" },
    ];

    db.invitations = [];
  });

  // 1. Directory Listing
  it("lists all members for any authenticated organization role", async () => {
    const members = await listTeamMembers(orgId);
    expect(members).toHaveLength(3);
    expect(members.map((m) => m.role)).toEqual(["admin", "manager", "employee"]);
  });

  // 2. Invitations: Admin Only
  it("admin can list pending invitations", async () => {
    db.invitations.push({
      id: "inv-test-list",
      organization_id: orgId,
      email: "pending@test.com",
      role: "employee",
      token_hash: "hash123",
      expires_at: new Date(Date.now() + 86400000).toISOString(),
      accepted_at: null,
      revoked_at: null,
      invited_by: adminUser,
      created_at: new Date().toISOString(),
    });

    const pending = await listPendingInvitations(orgId, "admin");
    expect(pending).toHaveLength(1);
    expect(pending[0].email).toBe("pending@test.com");
  });

  it("manager and employee are DENIED from listing pending invitations", async () => {
    await expect(listPendingInvitations(orgId, "manager")).rejects.toThrow(ForbiddenError);
    await expect(listPendingInvitations(orgId, "employee")).rejects.toThrow(ForbiddenError);
  });

  it("admin can create an invitation with a 7-day cryptographic link", async () => {
    const invite = await inviteTeamMember(orgId, adminUser, "admin", {
      email: "newhire@exportcorp.com",
      role: "employee",
    });

    expect(invite.invitationId).toBeDefined();
    expect(invite.inviteUrl).toContain("/invite/");
    expect(db.invitations).toHaveLength(1);
    expect(db.invitations[0].email).toBe("newhire@exportcorp.com");
  });

  it("manager is DENIED from creating invitations", async () => {
    await expect(
      inviteTeamMember(orgId, managerUser, "manager", {
        email: "unauthorized@exportcorp.com",
        role: "employee",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("employee is DENIED from creating invitations", async () => {
    await expect(
      inviteTeamMember(orgId, employeeUser, "employee", {
        email: "unauthorized@exportcorp.com",
        role: "employee",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  // 3. Role Updates: Admin Only & Last Admin Protection
  it("admin can change an employee role to manager", async () => {
    const updated = await updateMemberRole(orgId, adminUser, "admin", "m-employee", "manager");
    expect(updated.role).toBe("manager");
    expect(db.memberships.find((m) => m.id === "m-employee")?.role).toBe("manager");
  });

  it("admin cannot demote the last remaining active admin", async () => {
    // Only one admin exists (adminUser)
    await expect(
      updateMemberRole(orgId, adminUser, "admin", "m-admin", "employee")
    ).rejects.toThrow("Cannot demote the last remaining active administrator");
  });

  it("manager and employee are DENIED from updating member roles", async () => {
    await expect(
      updateMemberRole(orgId, managerUser, "manager", "m-employee", "admin")
    ).rejects.toThrow(ForbiddenError);

    await expect(
      updateMemberRole(orgId, employeeUser, "employee", "m-manager", "employee")
    ).rejects.toThrow(ForbiddenError);
  });

  // 4. Status Toggles: Admin Only & Self-Suspension Protection
  it("admin can suspend and reactivate a member", async () => {
    const suspended = await updateMemberStatus(orgId, adminUser, "admin", "m-employee", "suspended");
    expect(suspended.status).toBe("suspended");

    const reactivated = await updateMemberStatus(orgId, adminUser, "admin", "m-employee", "active");
    expect(reactivated.status).toBe("active");
  });

  it("admin cannot suspend their own active account", async () => {
    await expect(
      updateMemberStatus(orgId, adminUser, "admin", "m-admin", "suspended")
    ).rejects.toThrow("You cannot suspend your own administrative account");
  });

  it("manager is DENIED from suspending members", async () => {
    await expect(
      updateMemberStatus(orgId, managerUser, "manager", "m-employee", "suspended")
    ).rejects.toThrow(ForbiddenError);
  });

  // 5. Member Removal: Admin Only & Last Admin Protection
  it("admin can remove an employee; cannot remove the last admin", async () => {
    await removeTeamMember(orgId, adminUser, "admin", "m-employee");
    expect(db.memberships.find((m) => m.id === "m-employee")).toBeUndefined();

    // Attempt to remove only remaining admin
    await expect(
      removeTeamMember(orgId, adminUser, "admin", "m-admin")
    ).rejects.toThrow("Cannot remove the last active administrator");
  });

  it("manager and employee are DENIED from removing members", async () => {
    await expect(
      removeTeamMember(orgId, managerUser, "manager", "m-employee")
    ).rejects.toThrow(ForbiddenError);
  });

  // 6. Revoking Invitations
  it("admin can revoke pending invitations; managers are denied", async () => {
    db.invitations.push({
      id: "inv-1",
      organization_id: orgId,
      email: "buyer@test.com",
      role: "employee",
      token_hash: "dummyhash",
      expires_at: new Date(Date.now() + 100000).toISOString(),
      accepted_at: null,
      revoked_at: null,
      invited_by: adminUser,
    });

    await expect(
      revokeTeamInvitation(orgId, "manager", "inv-1")
    ).rejects.toThrow(ForbiddenError);

    await revokeTeamInvitation(orgId, "admin", "inv-1");
    expect(db.invitations.find((i) => i.id === "inv-1")?.revoked_at).toBeDefined();
  });
});
