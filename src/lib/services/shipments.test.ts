import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createMilestoneTemplate,
  createShipment,
  updateShipmentMilestone,
} from "./shipments";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockShipmentDb {
  orders: Record<string, unknown>[];
  order_line_items: Record<string, unknown>[];
  shipment_milestone_templates: Record<string, unknown>[];
  shipments: Record<string, unknown>[];
  shipment_milestones: Record<string, unknown>[];
  milestone_date_history: Record<string, unknown>[];
}

const db: MockShipmentDb = {
  orders: [],
  order_line_items: [],
  shipment_milestone_templates: [],
  shipments: [],
  shipment_milestones: [],
  milestone_date_history: [],
};

function makeQuery(table: keyof MockShipmentDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  const getFiltered = () => {
    const rows = db[table].filter((r) => filters.every((f) => f(r)));
    if (table === "shipments") {
      return rows.map((row) => ({
        ...row,
        orders: db.orders.find((o) => o.id === row.order_id) || null,
        shipment_milestones: db.shipment_milestones.filter(
          (m) => m.shipment_id === row.id
        ),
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
    single: vi.fn(() => {
      const item = getFiltered()[0] || null;
      return Promise.resolve({
        data: item,
        error: item ? null : { message: "Not found" },
      });
    }),
    then: (resolve: (val: unknown) => void) =>
      resolve({ data: getFiltered(), error: null }),
  };

  return builder;
}

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockShipmentDb) => ({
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

describe("M4 Partial Shipments & Immutable Milestone History", () => {
  beforeEach(() => {
    db.orders = [
      {
        id: "order-1",
        organization_id: "org-1",
        deal_id: "deal-1",
        order_number: "ORD-202612-001",
        order_status: "confirmed",
        shipment_summary_status: "not_started",
        payment_summary_status: "pending",
        owner_user_id: "emp-1",
      },
    ];
    db.order_line_items = [
      {
        id: "oli-1",
        organization_id: "org-1",
        order_id: "order-1",
        sku_code: "SKU-EXPORT-1",
        product_name: "Packed Goods Line A",
        unit: "cartons",
        ordered_qty: 100,
        shipped_qty: 0,
      },
    ];
    db.shipment_milestone_templates = [];
    db.shipments = [];
    db.shipment_milestones = [];
    db.milestone_date_history = [];
    vi.clearAllMocks();
  });

  it("allocates partial shipments without overflowing, preserves Original Planned Date, and appends milestone history", async () => {
    // Employee cannot configure milestone templates
    await expect(
      createMilestoneTemplate("org-1", "emp-1", "employee", {
        name: "Unauthorized Template",
        transport_mode: "sea",
        steps: [{ key: "ready", label: "Ready" }],
      })
    ).rejects.toThrow(ForbiddenError);

    // Partial Shipment #1: 40 of 100 cartons
    const shp1 = await createShipment("org-1", "emp-1", "employee", {
      order_id: "order-1",
      transport_mode: "sea",
      original_planned_etd: "2026-12-10",
      original_planned_eta: "2026-12-25",
      allocations: [{ order_line_item_id: "oli-1", allocated_qty: 40 }],
    });

    expect(shp1.milestones).toHaveLength(6);
    expect(db.orders[0].shipment_summary_status).toBe("partially_shipped");
    expect(db.order_line_items[0].shipped_qty).toBe(40);
    // Payment status remains strictly independent
    expect(db.orders[0].payment_summary_status).toBe("pending");

    // Attempt over-allocating remaining 60 cartons (asking 65 -> throws)
    await expect(
      createShipment("org-1", "emp-1", "employee", {
        order_id: "order-1",
        transport_mode: "sea",
        allocations: [{ order_line_item_id: "oli-1", allocated_qty: 65 }],
      })
    ).rejects.toThrow("only 60 remaining");

    // Partial Shipment #2: remaining 60 cartons -> order becomes fully_shipped
    await createShipment("org-1", "emp-1", "employee", {
      order_id: "order-1",
      transport_mode: "sea",
      allocations: [{ order_line_item_id: "oli-1", allocated_qty: 60 }],
    });
    expect(db.orders[0].shipment_summary_status).toBe("fully_shipped");

    // Milestone #2 already has originalPlannedDate = "2026-12-10" (ETD).
    // Updating estimate + delay reason must NOT overwrite originalPlannedDate and must append history!
    const dispatchedMilestone = shp1.milestones[1];
    expect(dispatchedMilestone.originalPlannedDate).toBe("2026-12-10");

    const updatedShp1 = await updateShipmentMilestone(
      "org-1",
      "emp-1",
      "employee",
      shp1.id,
      dispatchedMilestone.id,
      {
        status: "delayed",
        original_planned_date: "2099-01-01", // Attempted overwrite ignored!
        latest_estimated_date: "2026-12-13",
        delay_reason: "Vessel feeder slot rescheduled",
        update_source: "external_api",
        note: "Carrier feed delay update",
      }
    );

    const updatedMilestone = updatedShp1.milestones.find(
      (m) => m.id === dispatchedMilestone.id
    );
    expect(updatedMilestone?.originalPlannedDate).toBe("2026-12-10");
    expect(updatedMilestone?.latestEstimatedDate).toBe("2026-12-13");
    expect(updatedMilestone?.status).toBe("delayed");
    expect(updatedMilestone?.updateSource).toBe("external_api");
    expect(updatedMilestone?.history).toHaveLength(1);
    expect(updatedMilestone?.history[0].delayReason).toBe(
      "Vessel feeder slot rescheduled"
    );
  });
});
