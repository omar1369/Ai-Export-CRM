import { describe, it, expect, vi, beforeEach } from "vitest";
import { getBuyerBriefByDealId, upsertBuyerBriefForDeal } from "./buyer-briefs";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockBriefDb {
  deals: Record<string, unknown>[];
  buyer_briefs: Record<string, unknown>[];
  buyer_brief_items: Record<string, unknown>[];
}

const db: MockBriefDb = {
  deals: [],
  buyer_briefs: [],
  buyer_brief_items: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockBriefDb) => ({
    select: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        let filtered = db[table].filter((r) => r[col1] === val1);
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return chain;
          }),
          order: vi.fn(() => Promise.resolve({ data: filtered, error: null })),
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
        return chain;
      }),
    })),
    upsert: vi.fn((row: Record<string, unknown>) => {
      const existing = db[table].find(
        (r) => r.organization_id === row.organization_id && r.deal_id === row.deal_id
      );
      let record: Record<string, unknown>;
      if (existing) {
        Object.assign(existing, row);
        record = existing;
      } else {
        record = {
          id: `${table}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          created_at: new Date().toISOString(),
          ...row,
        };
        db[table].push(record);
      }
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: record, error: null })),
        })),
      };
    }),
    insert: vi.fn((rows: Record<string, unknown>[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      list.forEach((r, idx) => {
        db[table].push({
          id: `${table}-${Date.now()}-${idx}`,
          created_at: new Date().toISOString(),
          ...r,
        });
      });
      return Promise.resolve({ error: null });
    }),
    delete: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => ({
        eq: vi.fn((col2: string, val2: unknown) => {
          db[table] = db[table].filter((r) => !(r[col1] === val1 && r[col2] === val2));
          return Promise.resolve({ error: null });
        }),
      })),
    })),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("Multi-Line Buyer Briefs Service (M1)", () => {
  const orgId = "org-m1-1111";
  const dealId = "deal-m1-1111";
  const ownerId = "user-owner-1111";
  const colleagueId = "user-colleague-2222";

  beforeEach(() => {
    db.deals = [
      {
        id: dealId,
        organization_id: orgId,
        owner_user_id: ownerId,
        created_by: ownerId,
      },
    ];
    db.buyer_briefs = [];
    db.buyer_brief_items = [];
  });

  it("persists multi-SKU product lines, destination port, and missing info checklist for an opportunity", async () => {
    const saved = await upsertBuyerBriefForDeal(orgId, ownerId, "employee", dealId, {
      title: "Gulf Retail Initial Container Brief",
      destination_country: "AE",
      destination_port: "Jebel Ali Port",
      requested_incoterm: "CIF",
      requested_shipping_timing: "Next 30 days",
      buying_priority: "high",
      missing_info: ["Confirm Arabic nutrition label layout"],
      next_action: "Prepare CIF Dubai quotation options",
      next_action_due_at: "2026-12-10",
      items: [
        {
          sku_code: "SKU-A1",
          product_name: "Export Product Line Alpha",
          packaging_format: "Pillow Pack",
          pack_size: "500g",
          units_per_case: 20,
          label_language: "EN / AR",
          initial_order_qty: 1200,
          initial_qty_unit: "cartons",
          annual_volume_qty: 12,
          annual_volume_unit: "containers",
        },
        {
          sku_code: "SKU-B2",
          product_name: "Export Product Line Beta",
          packaging_format: "Bulk Bag",
          pack_size: "25kg",
          initial_order_qty: 20,
          initial_qty_unit: "metric tons",
        },
      ],
    });

    expect(saved.destinationPort).toBe("Jebel Ali Port");
    expect(saved.requestedIncoterm).toBe("CIF");
    expect(saved.missingInfo).toEqual(["Confirm Arabic nutrition label layout"]);
    expect(saved.items).toHaveLength(2);
    expect(saved.items[0].unitsPerCase).toBe(20);
    expect(saved.items[1].skuCode).toBe("SKU-B2");

    const fetched = await getBuyerBriefByDealId(orgId, dealId);
    expect(fetched?.items).toHaveLength(2);
  });

  it("denies non-owner employees from editing another rep's buyer brief", async () => {
    await expect(
      upsertBuyerBriefForDeal(orgId, colleagueId, "employee", dealId, {
        title: "Unauthorized Edit",
        items: [{ product_name: "Test SKU" }],
      })
    ).rejects.toThrow(ForbiddenError);
  });
});
