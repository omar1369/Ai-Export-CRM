import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  getFollowUpBuckets,
} from "./tasks";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockTaskDb {
  tasks: Record<string, unknown>[];
  contacts: Record<string, unknown>[];
  external_companies: Record<string, unknown>[];
  profiles: Record<string, unknown>[];
}

const db: MockTaskDb = {
  tasks: [],
  contacts: [],
  external_companies: [],
  profiles: [],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn((table: keyof MockTaskDb) => ({
      select: vi.fn(() => ({
        eq: vi.fn((col1: string, val1: unknown) => {
          const filtered = db[table].filter((r) => r[col1] === val1);
          return {
            eq: vi.fn((col2: string, val2: unknown) => {
              const further = filtered.filter((r) => r[col2] === val2);
              return {
                single: vi.fn(() => {
                  const item = further[0];
                  return Promise.resolve({
                    data: item || null,
                    error: item ? null : { message: "Not found" },
                  });
                }),
                eq: vi.fn((col3: string, val3: unknown) => {
                  const deepest = further.filter((r) => r[col3] === val3);
                  return {
                    order: vi.fn(() => ({
                      order: vi.fn(() => ({
                        range: vi.fn((start: number, end: number) =>
                          Promise.resolve({
                            data: deepest.slice(start, end + 1),
                            count: deepest.length,
                          })
                        ),
                      })),
                    })),
                  };
                }),
                order: vi.fn(() => ({
                  order: vi.fn(() => ({
                    range: vi.fn((start: number, end: number) =>
                      Promise.resolve({
                        data: further.slice(start, end + 1),
                        count: further.length,
                      })
                    ),
                  })),
                })),
              };
            }),
            order: vi.fn(() => ({
              order: vi.fn(() => ({
                range: vi.fn((start: number, end: number) =>
                  Promise.resolve({
                    data: filtered.slice(start, end + 1),
                    count: filtered.length,
                  })
                ),
              })),
            })),
            single: vi.fn(() => {
              const item = filtered[0];
              return Promise.resolve({
                data: item || null,
                error: item ? null : { message: "Not found" },
              });
            }),
          };
        }),
      })),
      insert: vi.fn((rows: Record<string, unknown> | Record<string, unknown>[]) => {
        const row = Array.isArray(rows) ? rows[0] : rows;
        const newRecord = {
          id: `task-${Date.now()}-${Math.random().toString(36).substring(7)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...row,
        };
        db[table].push(newRecord);
        return {
          select: vi.fn(() => ({
            single: vi.fn(() => Promise.resolve({ data: newRecord, error: null })),
          })),
        };
      }),
      update: vi.fn((updates: Record<string, unknown>) => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          eq: vi.fn((col2: string, val2: unknown) => {
            const found = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
            if (found) {
              Object.assign(found, updates);
            }
            return Promise.resolve({ error: null });
          }),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          eq: vi.fn((col2: string, val2: unknown) => {
            const idx = db[table].findIndex((r) => r[col1] === val1 && r[col2] === val2);
            if (idx !== -1) {
              db[table].splice(idx, 1);
            }
            return Promise.resolve({ error: null });
          }),
        })),
      })),
    })),
  })),
}));

describe("Tasks Service & Role Authorization", () => {
  const orgId = "org-1111-1111-1111-111111111111";
  const emp1 = "user-emp1";
  const emp2 = "user-emp2";
  const mgr = "user-mgr";

  beforeEach(() => {
    const now = Date.now();
    const daysFromNow = (days: number) => new Date(now + days * 24 * 60 * 60 * 1000).toISOString();

    db.tasks = [
      {
        id: "t-1",
        organization_id: orgId,
        title: "Send samples to Gulfood lead",
        description: "500g spaghetti box",
        priority: "high",
        status: "pending",
        due_at: daysFromNow(0), // Due today
        assigned_to: emp1,
        created_by: emp1,
        completed_at: null,
        completed_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "t-2",
        organization_id: orgId,
        title: "Colleague task: Call Riyadh buyer",
        description: "Discuss private label",
        priority: "medium",
        status: "pending",
        due_at: daysFromNow(-4), // Overdue
        assigned_to: emp2,
        created_by: emp2,
        completed_at: null,
        completed_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "t-3",
        organization_id: orgId,
        title: "Future meeting prep",
        description: "Prepare presentation",
        priority: "low",
        status: "pending",
        due_at: daysFromNow(10), // Upcoming
        assigned_to: emp1,
        created_by: mgr,
        completed_at: null,
        completed_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
  });

  it("lists tasks scoped to organization", async () => {
    const res = await listTasks(orgId);
    expect(res.tasks).toHaveLength(3);
    expect(res.total).toBe(3);
  });

  it("employee can create a new task assigned to self", async () => {
    const task = await createTask(orgId, emp1, "employee", {
      title: "Confirm lab analysis",
      priority: "urgent",
      dueAt: "2026-11-30T12:00:00Z",
    });

    expect(task.title).toBe("Confirm lab analysis");
    expect(task.priority).toBe("urgent");
    expect(task.assignedTo).toBe(emp1);
    expect(task.createdBy).toBe(emp1);
  });

  it("employee can update task assigned to self", async () => {
    const updated = await updateTask(orgId, emp1, "employee", "t-1", {
      title: "Send samples (UPDATED)",
      priority: "urgent",
    });

    expect(updated.title).toBe("Send samples (UPDATED)");
    expect(updated.priority).toBe("urgent");
  });

  it("employee can update task created by self even if assigned to someone else", async () => {
    // Add task created by emp1 but assigned to emp2
    db.tasks.push({
      id: "t-created-by-emp1",
      organization_id: orgId,
      title: "Shared task",
      assigned_to: emp2,
      created_by: emp1,
      priority: "medium",
      status: "pending",
    });

    const updated = await updateTask(orgId, emp1, "employee", "t-created-by-emp1", {
      title: "Shared task (UPDATED BY CREATOR)",
    });
    expect(updated.title).toBe("Shared task (UPDATED BY CREATOR)");
  });

  it("employee is DENIED from updating task assigned to colleague and not created by employee", async () => {
    await expect(
      updateTask(orgId, emp1, "employee", "t-2", {
        title: "Malicious modification",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("employee is DENIED from reassigning task to another team member", async () => {
    // t-3 was created by manager, assigned to emp1
    await expect(
      updateTask(orgId, emp1, "employee", "t-3", {
        assignedTo: emp2,
      })
    ).rejects.toThrow("Only managers or the task creator can reassign this task");
  });

  it("manager can update and reassign ANY task in the organization", async () => {
    const updated = await updateTask(orgId, mgr, "manager", "t-2", {
      priority: "urgent",
      assignedTo: emp1,
    });

    expect(updated.priority).toBe("urgent");
    expect(updated.assignedTo).toBe(emp1);
  });

  it("completing a task auto-records completed_at and completed_by", async () => {
    const completed = await updateTask(orgId, emp1, "employee", "t-1", {
      status: "completed",
    });

    expect(completed.status).toBe("completed");
    expect(completed.completedAt).toBeDefined();
    expect(completed.completedBy).toBe(emp1);
  });

  it("reopening a completed task clears completed_at and completed_by", async () => {
    // Complete it first
    await updateTask(orgId, emp1, "employee", "t-1", { status: "completed" });
    // Reopen it
    const reopened = await updateTask(orgId, emp1, "employee", "t-1", { status: "pending" });

    expect(reopened.status).toBe("pending");
    expect(reopened.completedAt).toBeNull();
    expect(reopened.completedBy).toBeNull();
  });

  it("creator and manager can delete tasks; non-creator employee is denied", async () => {
    // emp1 cannot delete t-2 (owned & created by emp2)
    await expect(deleteTask(orgId, emp1, "employee", "t-2")).rejects.toThrow(ForbiddenError);

    // emp1 can delete t-1 (created by emp1)
    await deleteTask(orgId, emp1, "employee", "t-1");
    expect(db.tasks.find((t) => t.id === "t-1")).toBeUndefined();

    // mgr can delete any task
    await deleteTask(orgId, mgr, "manager", "t-2");
    expect(db.tasks.find((t) => t.id === "t-2")).toBeUndefined();
  });

  it("getFollowUpBuckets categorizes tasks into overdue, dueToday, upcoming", async () => {
    const buckets = await getFollowUpBuckets(orgId, undefined, "UTC");
    expect(buckets.counts.overdue).toBeGreaterThanOrEqual(1);
    expect(buckets.counts.upcoming).toBeGreaterThanOrEqual(1);
  });
});
