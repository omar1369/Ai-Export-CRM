import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listNotifications,
  getUnreadNotificationsCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  createNotification,
  verifyDestinationRecordAccess,
} from "./notifications";

interface MockNotifsDb {
  notifications: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  deals: Record<string, unknown>[];
  contacts: Record<string, unknown>[];
  external_companies: Record<string, unknown>[];
}

const db: MockNotifsDb = {
  notifications: [],
  tasks: [],
  deals: [],
  contacts: [],
  external_companies: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockNotifsDb) => ({
    select: vi.fn((_cols?: string, options?: { count?: string; head?: boolean }) => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        let filtered = db[table].filter((r) => r[col1] === val1);
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return chain;
          }),
          order: vi.fn(() => ({
            range: vi.fn((start: number, end: number) =>
              Promise.resolve({
                data: filtered.slice(start, end + 1),
                count: filtered.length,
                error: null,
              })
            ),
          })),
          maybeSingle: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({ data: item || null, error: null });
          }),
          single: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({
              data: item || null,
              error: item ? null : { message: "Not found" },
            });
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
    insert: vi.fn((toInsert: Record<string, unknown>) => {
      const item = {
        id: toInsert.id || `notif-${Date.now()}`,
        created_at: new Date().toISOString(),
        ...toInsert,
      };
      db[table].push(item);
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: item, error: null })),
        })),
      };
    }),
    update: vi.fn((updates: Record<string, unknown>) => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            const item = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
            if (item) Object.assign(item, updates);
            return chain;
          }),
          then: (resolve: (val: unknown) => void) => {
            db[table].filter((r) => r[col1] === val1).forEach((r) => Object.assign(r, updates));
            return resolve({ error: null });
          },
        };
        return chain;
      }),
    })),
    delete: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => ({
        eq: vi.fn((col2: string, val2: unknown) => {
          const chain = {
            eq: vi.fn((col3: string, val3: unknown) => {
              const idx = db[table].findIndex(
                (r) => r[col1] === val1 && r[col2] === val2 && r[col3] === val3
              );
              if (idx >= 0) db[table].splice(idx, 1);
              return Promise.resolve({ error: null });
            }),
            then: (resolve: (val: unknown) => void) => {
              const idx = db[table].findIndex((r) => r[col1] === val1 && r[col2] === val2);
              if (idx >= 0) db[table].splice(idx, 1);
              return resolve({ error: null });
            },
          };
          return chain;
        }),
      })),
    })),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("Notifications Domain Service (Phase 9)", () => {
  const orgA = "11111111-1111-4111-8111-111111111111";
  const orgB = "22222222-2222-4222-8222-222222222222";
  const user1 = "user-1111-1111-1111-111111111111";
  const user2 = "user-2222-2222-2222-222222222222";

  beforeEach(() => {
    db.notifications = [
      {
        id: "notif-1",
        organization_id: orgA,
        recipient_user_id: user1,
        title: "New Task Assigned",
        message: "You have been assigned: Send laboratory certificates to Hamburg buyer",
        link_url: "/app/tasks/t-1",
        category: "task_assignment",
        is_read: false,
        created_at: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: "notif-2",
        organization_id: orgA,
        recipient_user_id: user1,
        title: "Task Overdue Reminder",
        message: "Review quotation requested deadline is overdue",
        link_url: "/app/tasks/t-2",
        category: "task_overdue",
        is_read: false,
        created_at: new Date(Date.now() - 7200000).toISOString(),
      },
      {
        id: "notif-3",
        organization_id: orgA,
        recipient_user_id: user1,
        title: "AI Business Card Ready",
        message: "Extraction proposal from Gulfood 2026 is ready for review",
        link_url: "/app/capture/prop-1",
        category: "ai_proposal_ready",
        is_read: true,
        created_at: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: "notif-other-user",
        organization_id: orgA,
        recipient_user_id: user2,
        title: "Other User Alert",
        message: "Private notification for user 2",
        link_url: "/app/tasks/t-3",
        category: "general",
        is_read: false,
        created_at: new Date().toISOString(),
      },
    ];

    db.tasks = [
      { id: "t-1", organization_id: orgA, title: "Send certificates" },
      { id: "t-org-b", organization_id: orgB, title: "Foreign org task" },
    ];

    db.deals = [
      { id: "deal-1", organization_id: orgA, name: "Olive oil export" },
    ];

    db.contacts = [
      { id: "c-1", organization_id: orgA, full_name: "Karim Zaki" },
    ];

    db.external_companies = [
      { id: "comp-1", organization_id: orgA, name: "Hamburg Food Import GmbH" },
    ];
  });

  it("lists notifications strictly scoped to recipient user and organization", async () => {
    const res = await listNotifications(orgA, user1);
    expect(res.notifications).toHaveLength(3);
    expect(res.total).toBe(3);
    expect(res.notifications.every((n) => n.recipientUserId === user1)).toBe(true);
  });

  it("calculates accurate unread count", async () => {
    const unread = await getUnreadNotificationsCount(orgA, user1);
    expect(unread).toBe(2);
  });

  it("marks a single notification as read", async () => {
    await markNotificationAsRead(orgA, user1, "notif-1");
    const item = db.notifications.find((n) => n.id === "notif-1");
    expect(item?.is_read).toBe(true);
  });

  it("marks all notifications as read for the user", async () => {
    await markAllNotificationsAsRead(orgA, user1);
    const userNotifs = db.notifications.filter((n) => n.recipient_user_id === user1);
    expect(userNotifs.every((n) => n.is_read === true)).toBe(true);
  });

  it("deletes a notification", async () => {
    await deleteNotification(orgA, user1, "notif-1");
    expect(db.notifications.find((n) => n.id === "notif-1")).toBeUndefined();
  });

  it("creates a notification with category", async () => {
    const created = await createNotification(orgA, {
      recipient_user_id: user1,
      title: "Contact Reassigned",
      message: "Lead Karim Zaki was assigned to you",
      link_url: "/app/contacts/c-1",
      category: "contact_assignment",
    });

    expect(created.title).toBe("Contact Reassigned");
    expect(created.category).toBe("contact_assignment");
    expect(created.isRead).toBe(false);
  });

  // Access Verification for Destination Records
  it("verifies accessible destination record successfully", async () => {
    // Task t-1 exists in orgA
    const resTask = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/tasks/t-1");
    expect(resTask.accessible).toBe(true);
    expect(resTask.targetUrl).toBe("/app/tasks/t-1");

    // Deal deal-1 exists in orgA
    const resDeal = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/deals/deal-1");
    expect(resDeal.accessible).toBe(true);
    expect(resDeal.targetUrl).toBe("/app/deals/deal-1");

    // Contact c-1 exists in orgA
    const resContact = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/contacts/c-1");
    expect(resContact.accessible).toBe(true);

    // General app URL
    const resGen = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/pipeline");
    expect(resGen.accessible).toBe(true);
  });

  it("blocks navigation and returns safe reason when record does not exist or belongs to another org", async () => {
    // Task t-org-b belongs to orgB; checked with orgA context
    const resForeign = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/tasks/t-org-b");
    expect(resForeign.accessible).toBe(false);
    expect(resForeign.targetUrl).toBe("/app/tasks");
    expect(resForeign.reason).toContain("no longer exists or belongs to another organization");

    // Non-existent deal
    const resMissingDeal = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/deals/missing-deal");
    expect(resMissingDeal.accessible).toBe(false);
    expect(resMissingDeal.targetUrl).toBe("/app/pipeline");

    // Non-existent contact
    const resMissingContact = await verifyDestinationRecordAccess(orgA, user1, "employee", "/app/contacts/missing-c");
    expect(resMissingContact.accessible).toBe(false);
    expect(resMissingContact.targetUrl).toBe("/app/contacts");
  });
});
