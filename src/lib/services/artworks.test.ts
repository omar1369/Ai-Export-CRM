import { describe, it, expect, vi, beforeEach } from "vitest";
import { createArtworkRecord, updateArtworkRecord } from "./artworks";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockArtworkDb {
  artworks: Record<string, unknown>[];
  artwork_versions: Record<string, unknown>[];
}

const db: MockArtworkDb = {
  artworks: [],
  artwork_versions: [],
};

function makeQuery(table: keyof MockArtworkDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  const getFiltered = () => {
    const rows = db[table].filter((r) => filters.every((f) => f(r)));
    if (table === "artworks") {
      return rows.map((row) => ({
        ...row,
        artwork_versions: db.artwork_versions.filter((v) => v.artwork_id === row.id),
      }));
    }
    return rows;
  };

  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn((col: string, val: unknown) => {
      filters.push((r) => r[col] === val);
      return builder;
    }),
    in: vi.fn((col: string, vals: unknown[]) => {
      filters.push((r) => vals.includes(r[col]));
      return builder;
    }),
    order: vi.fn(() => builder),
    then: (resolve: (val: unknown) => void) =>
      resolve({ data: getFiltered(), error: null }),
  };

  return builder;
}

const createMockSupabase = () => ({
  storage: {
    from: vi.fn(() => ({
      createSignedUrl: vi.fn(async (path: string) => ({
        data: { signedUrl: `https://signed.example/${path}` },
        error: null,
      })),
    })),
  },
  from: vi.fn((table: keyof MockArtworkDb) => ({
    select: vi.fn(() => makeQuery(table)),
    insert: vi.fn((rows: Record<string, unknown> | Record<string, unknown>[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const inserted = list.map((r, idx) => {
        const rec: Record<string, unknown> = {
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
        })),
        then: (resolve: (val: unknown) => void) =>
          resolve({ data: inserted, error: null }),
      };
    }),
    update: vi.fn((updates: Record<string, unknown>) => {
      const updateFilters: Array<(r: Record<string, unknown>) => boolean> = [];
      const chain = {
        eq: vi.fn((col: string, val: unknown) => {
          updateFilters.push((r) => r[col] === val);
          return chain;
        }),
        then: (resolve: (val: unknown) => void) => {
          db[table].forEach((row) => {
            if (updateFilters.every((f) => f(row))) {
              Object.assign(row, updates);
            }
          });
          resolve({ error: null });
        },
      };
      return chain;
    }),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("M3 Packaging Artwork Vault Service", () => {
  beforeEach(() => {
    db.artworks = [];
    db.artwork_versions = [];
    vi.clearAllMocks();
  });

  it("enforces Manager/Admin lock for approval and locks v1 when uploading replacement v2", async () => {
    const art = await createArtworkRecord("org-1", "emp-1", {
      product_name: "1kg Export Bag Proof",
      sku_code: "SKU-EXPORT-100",
      file_name: "proof_v1.pdf",
      storage_path: "org-1/proof_v1.pdf",
      mime_type: "application/pdf",
      file_size_bytes: 1024,
      confirmed_production_date: "2026-12-15",
      confirmed_dispatch_date: "2026-12-22",
    });

    expect(art.currentVersion).toBe(1);
    expect(art.status).toBe("preparing");

    // Employee cannot self-approve artwork
    await expect(
      updateArtworkRecord("org-1", "emp-1", "employee", art.id, {
        status: "approved",
      })
    ).rejects.toThrow(ForbiddenError);

    // Manager approves v1 -> locks approved snapshot
    const approved = await updateArtworkRecord("org-1", "mgr-1", "manager", art.id, {
      status: "approved",
      approval_evidence_notes: "Approved signed print proof",
    });
    expect(approved.status).toBe("approved");
    expect(approved.approvedFileLocked).toBe(true);
    expect(approved.versions[0].isLocked).toBe(true);

    // Uploading a replacement version v2 locks v1 & resets v2 to internal_review (Gate #5)
    const replaced = await updateArtworkRecord("org-1", "emp-1", "employee", art.id, {
      new_version: {
        file_name: "proof_v2_revised_barcode.pdf",
        storage_path: "org-1/proof_v2.pdf",
        mime_type: "application/pdf",
        file_size_bytes: 2048,
        change_notes: "Updated GS1 barcode placement",
      },
    });

    expect(replaced.currentVersion).toBe(2);
    expect(replaced.status).toBe("internal_review");
    expect(replaced.approvedFileLocked).toBe(false);
    expect(replaced.versions.length).toBe(2);
  });
});
