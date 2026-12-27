import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseCsvText, guessColumnMapping, buildCsvReport } from "@/lib/utils/csv";
import {
  evaluateMappedImportRows,
  stageAndValidateImportBatch,
  commitImportBatch,
} from "./imports";

interface MockImportsDb {
  contacts: Record<string, unknown>[];
  external_companies: Record<string, unknown>[];
  import_batches: Record<string, unknown>[];
  import_rows: Record<string, unknown>[];
}

const db: MockImportsDb = {
  contacts: [],
  external_companies: [],
  import_batches: [],
  import_rows: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockImportsDb) => ({
    select: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        let filtered = db[table].filter((r) => r[col1] === val1);
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return chain;
          }),
          is: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => (val2 === null ? r[col2] == null : r[col2] === val2));
            return chain;
          }),
          order: vi.fn(() => {
            const orderedRes = {
              data: filtered,
              error: null,
              limit: vi.fn(() => Promise.resolve({ data: filtered, error: null })),
              then: (resolve: (val: unknown) => void) => resolve({ data: filtered, error: null }),
            };
            return orderedRes;
          }),
          single: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({
              data: item || null,
              error: item ? null : { message: "Not found" },
            });
          }),
          then: (resolve: (val: unknown) => void) => resolve({ data: filtered, error: null }),
        };
        return chain;
      }),
    })),
    insert: vi.fn((rows: Record<string, unknown> | Record<string, unknown>[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const inserted = list.map((r, idx) => {
        const rec = {
          id: `${table}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...r,
        };
        db[table].push(rec);
        return rec;
      });
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: inserted[0], error: null })),
          then: (resolve: (val: unknown) => void) => resolve({ data: inserted, error: null }),
        })),
        then: (resolve: (val: unknown) => void) => resolve({ data: inserted, error: null }),
      };
    }),
    update: vi.fn((updates: Record<string, unknown>) => ({
      eq: vi.fn((col1: string, val1: unknown) => ({
        eq: vi.fn((col2: string, val2: unknown) => {
          const item = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
          if (item) Object.assign(item, updates);
          return Promise.resolve({ error: null });
        }),
      })),
    })),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("Customer CSV Parser & Duplicate-Safe Import Engine (M1)", () => {
  const orgId = "org-import-1111";
  const userId = "user-emp-1111";

  beforeEach(() => {
    db.contacts = [
      {
        id: "existing-contact-1",
        organization_id: orgId,
        external_company_id: "existing-company-1",
        full_name: "Elena Rostova",
        email: "elena@baltictrade.de",
        phone: "+49 40 123 456",
        archived_at: null,
        notes: "Original Note — MUST NOT BE OVERWRITTEN",
      },
    ];
    db.external_companies = [
      {
        id: "existing-company-1",
        organization_id: orgId,
        name: "Baltic Trade GmbH",
        archived_at: null,
      },
    ];
    db.import_batches = [];
    db.import_rows = [];
  });

  it("parses RFC 4180 CSV with BOM, quoted commas, and generates downloadable CSV reports", () => {
    const csvInput =
      '\uFEFF"Company Name","Full Name","Email","Country Code"\r\n' +
      '"Nordic, Foods AB","Sven Lindqvist","sven@nordicfoods.se","SE"\r\n' +
      '"Mediterranean ""Olives"" Co","Amina Hassan","amina@medolives.eg","EG"';

    const parsed = parseCsvText(csvInput);
    expect(parsed.headers).toEqual(["Company Name", "Full Name", "Email", "Country Code"]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]["Company Name"]).toBe("Nordic, Foods AB");
    expect(parsed.rows[1]["Company Name"]).toBe('Mediterranean "Olives" Co');

    const mapping = guessColumnMapping(parsed.headers);
    expect(mapping.company_name).toBe("Company Name");
    expect(mapping.full_name).toBe("Full Name");
    expect(mapping.email).toBe("Email");
    expect(mapping.country_code).toBe("Country Code");

    const report = buildCsvReport(["Row", "Note"], [[1, 'Comma, and "Quote"']]);
    expect(report).toContain('"Comma, and ""Quote"""');
  });

  it("flags duplicates and NEVER silently overwrites existing customer records", async () => {
    const staged = await stageAndValidateImportBatch(orgId, userId, {
      file_name: "buyers_2026.csv",
      column_mapping: {
        full_name: "Name",
        company_name: "Company",
        email: "Email",
        phone: "Phone",
        country_code: "Country",
      },
      rows: [
        // Row 1: Duplicate existing email -> must default to skip & not overwrite Elena!
        {
          Name: "Elena Modified Name",
          Company: "Baltic Trade GmbH",
          Email: "elena@baltictrade.de",
          Phone: "+49 40 999 000",
          Country: "DE",
        },
        // Row 2: New buyer under existing Baltic Trade company -> link_existing_company
        {
          Name: "Lukas Meyer",
          Company: "Baltic Trade GmbH",
          Email: "lukas@baltictrade.de",
          Phone: "+49 40 777 888",
          Country: "DE",
        },
        // Row 3: Invalid row (missing Full Name + bad email)
        {
          Name: "",
          Company: "Bad Corp",
          Email: "not-an-email",
          Phone: "",
          Country: "XX",
        },
      ],
    });

    expect(staged.rows).toHaveLength(3);
    expect(staged.rows[0].duplicateMatchInfo?.matchedContactId).toBe("existing-contact-1");
    expect(staged.rows[0].resolutionAction).toBe("skip");
    expect(staged.rows[1].duplicateMatchInfo?.matchedCompanyId).toBe("existing-company-1");
    expect(staged.rows[1].resolutionAction).toBe("link_existing_company");
    expect(staged.rows[2].validationErrors.length).toBeGreaterThan(0);

    const committed = await commitImportBatch(orgId, userId, "employee", staged.id, {
      [staged.rows[0].id]: "skip",
      [staged.rows[1].id]: "link_existing_company",
    });

    expect(committed.status).toBe("completed");
    expect(committed.importedCount).toBe(1);
    expect(committed.skippedDuplicateCount).toBe(1);
    expect(committed.errorCount).toBe(1);

    // Existing Elena contact must remain completely untouched
    const existingElena = db.contacts.find((c) => c.id === "existing-contact-1");
    expect(existingElena?.full_name).toBe("Elena Rostova");
    expect(existingElena?.notes).toBe("Original Note — MUST NOT BE OVERWRITTEN");

    // New Lukas contact linked to existing company without creating duplicate company
    expect(db.external_companies).toHaveLength(1);
    const lukas = db.contacts.find((c) => c.email === "lukas@baltictrade.de");
    expect(lukas?.external_company_id).toBe("existing-company-1");
  });

  it("detects duplicate emails within the same CSV upload batch", () => {
    const evaluated = evaluateMappedImportRows({
      rows: [
        { Name: "Buyer One", Email: "same@buyer.com" },
        { Name: "Buyer Two", Email: "SAME@buyer.com" },
      ],
      columnMapping: { full_name: "Name", email: "Email" },
      existingContacts: [],
      existingCompanies: [],
    });

    expect(evaluated[0].resolutionAction).toBe("create_new");
    expect(evaluated[1].duplicateMatchInfo?.reason).toContain("earlier in this CSV");
    expect(evaluated[1].resolutionAction).toBe("skip");
  });

  it("bulk-commits 120 rows in chunked batches linking shared companies without data loss", async () => {
    const rows = Array.from({ length: 120 }, (_, i) => ({
      Name: `Buyer ${i + 1}`,
      Company: `Shared Export Co ${Math.floor(i / 3) + 1}`,
      Email: `bulk${i + 1}@regina-sim.example`,
      Phone: `+96650000${String(1000 + i)}`,
      Country: "SA",
    }));

    const staged = await stageAndValidateImportBatch(orgId, userId, {
      file_name: "bulk-120.csv",
      column_mapping: {
        full_name: "Name",
        company_name: "Company",
        email: "Email",
        phone: "Phone",
        country_code: "Country",
      },
      rows,
    });

    const committed = await commitImportBatch(orgId, userId, "admin", staged.id, {});
    expect(committed.status).toBe("completed");
    expect(committed.importedCount).toBe(120);
    expect(committed.skippedDuplicateCount).toBe(0);
    expect(committed.errorCount).toBe(0);
    // 1 existing company + 40 unique new companies (120 / 3)
    expect(db.external_companies).toHaveLength(41);
    // 1 existing contact + 120 new contacts
    expect(db.contacts).toHaveLength(121);
  });
});
