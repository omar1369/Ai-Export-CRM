import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listCompanies,
  getCompanyById,
  updateCompany,
} from "./companies";

interface MockCompanyDb {
  external_companies: Record<string, unknown>[];
  contacts: Record<string, unknown>[];
  interactions: Record<string, unknown>[];
}

const db: MockCompanyDb = {
  external_companies: [],
  contacts: [],
  interactions: [],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn((table: keyof MockCompanyDb) => ({
      select: vi.fn(() => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          is: vi.fn((col2: string, val2: unknown) => {
            const filtered = db[table].filter(
              (r) => r[col1] === val1 && (val2 === null ? r[col2] === null : r[col2] === val2)
            );
            return {
              order: vi.fn(() => ({
                range: vi.fn((start: number, end: number) =>
                  Promise.resolve({
                    data: filtered.slice(start, end + 1),
                    count: filtered.length,
                  })
                ),
              })),
              maybeSingle: vi.fn(() => Promise.resolve({ data: filtered[0] || null })),
            };
          }),
          eq: vi.fn((col2: string, val2: unknown) => ({
            is: vi.fn((col3: string, val3: unknown) => {
              const filtered = db[table].filter(
                (r) =>
                  r[col1] === val1 &&
                  r[col2] === val2 &&
                  (val3 === null ? r[col3] === null : r[col3] === val3)
              );
              return {
                order: vi.fn(() => Promise.resolve({ data: filtered })),
                maybeSingle: vi.fn(() => Promise.resolve({ data: filtered[0] || null })),
              };
            }),
            order: vi.fn(() => {
              const filtered = db[table].filter(
                (r) => r[col1] === val1 && r[col2] === val2
              );
              return Promise.resolve({ data: filtered });
            }),
          })),
        })),
      })),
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

describe("Companies Service", () => {
  const orgId = "org-test-111";

  beforeEach(() => {
    db.external_companies = [
      {
        id: "comp-1",
        organization_id: orgId,
        name: "Arabian Gulf Distribution LLC",
        country_code: "AE",
        city: "Dubai",
        industry: "Food Import",
        contacts: [{ id: "c-1" }, { id: "c-2" }],
        archived_at: null,
        created_at: new Date().toISOString(),
      },
    ];
    db.contacts = [
      {
        id: "c-1",
        external_company_id: "comp-1",
        organization_id: orgId,
        full_name: "Contact One",
        archived_at: null,
      },
      {
        id: "c-2",
        external_company_id: "comp-1",
        organization_id: orgId,
        full_name: "Contact Two",
        archived_at: null,
      },
    ];
    db.interactions = [];
  });

  it("lists companies and computes linked contact counts", async () => {
    const result = await listCompanies(orgId);
    expect(result.companies).toHaveLength(1);
    expect(result.companies[0].name).toBe("Arabian Gulf Distribution LLC");
    expect(result.companies[0].contactsCount).toBe(2);
  });

  it("retrieves company detail with multiple linked contacts", async () => {
    const detail = await getCompanyById(orgId, "comp-1");
    expect(detail).toBeDefined();
    expect(detail?.name).toBe("Arabian Gulf Distribution LLC");
    expect(detail?.contacts).toHaveLength(2);
  });

  it("updates company fields", async () => {
    await updateCompany(orgId, "comp-1", {
      city: "Abu Dhabi",
      website: "https://gulfdist.ae",
    });

    const comp = db.external_companies.find((c) => c.id === "comp-1");
    expect(comp?.city).toBe("Abu Dhabi");
    expect(comp?.website).toBe("https://gulfdist.ae");
  });
});
