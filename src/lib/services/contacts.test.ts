import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listContacts,
  updateContact,
  archiveContact,
} from "./contacts";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockContactDb {
  contacts: Record<string, unknown>[];
  external_companies: Record<string, unknown>[];
  interactions: Record<string, unknown>[];
  buyer_requirements: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  attachments: Record<string, unknown>[];
}

const db: MockContactDb = {
  contacts: [],
  external_companies: [],
  interactions: [],
  buyer_requirements: [],
  tasks: [],
  attachments: [],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn((table: keyof MockContactDb) => ({
      select: vi.fn(() => {
        return {
          eq: vi.fn((col1: string, val1: unknown) => {
            return {
              is: vi.fn((col2: string, val2: unknown) => {
                const filtered = db[table].filter(
                  (r) => r[col1] === val1 && (val2 === null ? r[col2] === null : r[col2] === val2)
                );
                return {
                  eq: vi.fn((col3: string, val3: unknown) => {
                    const further = filtered.filter((r) => r[col3] === val3);
                    return {
                      order: vi.fn(() => ({
                        range: vi.fn((start: number, end: number) =>
                          Promise.resolve({
                            data: further.slice(start, end + 1),
                            count: further.length,
                          })
                        ),
                      })),
                    };
                  }),
                  or: vi.fn(() => {
                    // Simple search filter simulation
                    return {
                      order: vi.fn(() => ({
                        range: vi.fn((start: number, end: number) =>
                          Promise.resolve({
                            data: filtered.slice(start, end + 1),
                            count: filtered.length,
                          })
                        ),
                      })),
                    };
                  }),
                  order: vi.fn(() => ({
                    range: vi.fn((start: number, end: number) =>
                      Promise.resolve({
                        data: filtered.slice(start, end + 1),
                        count: filtered.length,
                      })
                    ),
                  })),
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
                };
              }),
              eq: vi.fn((col2: string, val2: unknown) => {
                const filtered = db[table].filter(
                  (r) => r[col1] === val1 && r[col2] === val2
                );
                return {
                  is: vi.fn((col3: string, val3: unknown) => {
                    const further = filtered.filter(
                      (r) => (val3 === null ? r[col3] === null : r[col3] === val3)
                    );
                    return {
                      single: vi.fn(() => {
                        const item = further[0];
                        return Promise.resolve({
                          data: item || null,
                          error: item ? null : { message: "Not found" },
                        });
                      }),
                      maybeSingle: vi.fn(() => {
                        const item = further[0];
                        return Promise.resolve({ data: item || null, error: null });
                      }),
                    };
                  }),
                  order: vi.fn(() => Promise.resolve({ data: filtered })),
                };
              }),
              single: vi.fn(() => {
                const item = db[table].find((r) => r[col1] === val1);
                return Promise.resolve({
                  data: item || null,
                  error: item ? null : { message: "Not found" },
                });
              }),
            };
          }),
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
    })),
  })),
}));

describe("Contacts Service & Option B Authorization", () => {
  const orgA = "org-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const orgB = "org-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const employee1 = "user-emp1";
  const employee2 = "user-emp2";
  const manager = "user-mgr";

  beforeEach(() => {
    db.contacts = [
      {
        id: "c-1",
        organization_id: orgA,
        full_name: "Tariq Mansoor",
        email: "tariq@gulf.ae",
        phone: "+971501111111",
        assigned_to: employee1,
        status: "active",
        lead_source: "exhibition",
        country_code: "AE",
        city: "Dubai",
        archived_at: null,
        created_at: new Date().toISOString(),
        external_companies: { id: "comp-1", name: "Gulf Trading" },
      },
      {
        id: "c-2",
        organization_id: orgA,
        full_name: "Fatima Al-Sayed",
        email: "fatima@riyadh.sa",
        phone: "+966502222222",
        assigned_to: employee2, // Assigned to employee2!
        status: "new",
        lead_source: "referral",
        country_code: "SA",
        city: "Riyadh",
        archived_at: null,
        created_at: new Date().toISOString(),
        external_companies: { id: "comp-2", name: "Riyadh Imports" },
      },
      {
        id: "c-3-orgB",
        organization_id: orgB, // Different Tenant!
        full_name: "Alien Contact",
        email: "alien@otherorg.com",
        assigned_to: "user-other",
        archived_at: null,
        created_at: new Date().toISOString(),
      },
    ];
  });

  it("Option B Read: Employee 1 can view all contacts in Org A (including contacts assigned to Employee 2)", async () => {
    const result = await listContacts(orgA);
    expect(result.contacts).toHaveLength(2);
    expect(result.contacts.map((c) => c.fullName)).toContain("Tariq Mansoor");
    expect(result.contacts.map((c) => c.fullName)).toContain("Fatima Al-Sayed");
  });

  it("Option B Update: Employee 1 can successfully update contact assigned to them", async () => {
    await updateContact(orgA, employee1, "employee", "c-1", {
      fullName: "Tariq Mansoor Updated",
      jobTitle: "Senior Director",
    });

    const contact = db.contacts.find((c) => c.id === "c-1");
    expect(contact?.full_name).toBe("Tariq Mansoor Updated");
    expect(contact?.job_title).toBe("Senior Director");
  });

  it("Option B Denial: Employee 1 is FORBIDDEN from updating contact assigned to Employee 2", async () => {
    await expect(
      updateContact(orgA, employee1, "employee", "c-2", {
        fullName: "Hacked by Colleague",
      })
    ).rejects.toThrow(ForbiddenError);

    // Verify contact was NOT modified
    const contact = db.contacts.find((c) => c.id === "c-2");
    expect(contact?.full_name).toBe("Fatima Al-Sayed");
  });

  it("Manager Permission: Manager can update contacts assigned to ANY employee in the organization", async () => {
    await updateContact(orgA, manager, "manager", "c-2", {
      status: "contacted",
    });

    const contact = db.contacts.find((c) => c.id === "c-2");
    expect(contact?.status).toBe("contacted");
  });

  it("Cross-Tenant Denial: Cannot access or update contact belonging to another organization", async () => {
    await expect(
      updateContact(orgA, manager, "manager", "c-3-orgB", {
        fullName: "Cross tenant hijack",
      })
    ).rejects.toThrow("Contact not found or inaccessible");
  });

  it("Archival Permission: Only Managers and Admins can archive contacts; employees are denied", async () => {
    await expect(
      archiveContact(orgA, "employee", "c-1")
    ).rejects.toThrow(ForbiddenError);

    await archiveContact(orgA, "manager", "c-1");
    const contact = db.contacts.find((c) => c.id === "c-1");
    expect(contact?.archived_at).toBeDefined();
  });
});
