import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createOrderFromQuotation,
  getOrderById,
  updateOrder,
} from "./orders";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockOrderDb {
  deals: Record<string, unknown>[];
  orders: Record<string, unknown>[];
  order_line_items: Record<string, unknown>[];
  shipments: Record<string, unknown>[];
}

const db: MockOrderDb = {
  deals: [],
  orders: [],
  order_line_items: [],
  shipments: [],
};

const mockQuoteState = {
  status: "approved",
};

function makeQuery(table: keyof MockOrderDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  const getFiltered = () => db[table].filter((r) => filters.every((f) => f(r)));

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
    maybeSingle: vi.fn(() => Promise.resolve({ data: getFiltered()[0] || null, error: null })),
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
  from: vi.fn((table: keyof MockOrderDb) => ({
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

vi.mock("@/lib/services/quotations", () => ({
  getQuotationById: vi.fn(async () => ({
    id: "quote-1",
    organizationId: "org-1",
    dealId: "deal-1",
    contactId: "contact-1",
    quoteNumber: "Q-202612-TEST",
    currentVersion: 2,
    status: mockQuoteState.status,
    acceptedPoRef: "PO-8891",
    currencyCode: "USD",
    incoterm: "CIF",
    namedPlace: "Hamburg",
    paymentTerms: "30% deposit",
    ownerUserId: "emp-1",
    alternatives: [
      {
        id: "alt-1",
        label: "Option A",
        isSelectedByBuyer: true,
        totals: { grandTotal: 2500 },
        lines: [
          {
            id: "ql-1",
            skuCode: "SKU-1",
            productName: "Export Carton Product",
            packagingFormat: "10kg Carton",
            packSize: "10kg",
            unit: "cartons",
            quantity: 100,
            unitPrice: 25,
            discountPct: 0,
            taxPct: 0,
            internalUnitCost: 14.2,
            lineTotal: 2500,
          },
        ],
      },
    ],
  })),
}));

describe("M4 Export Orders Service & Role Guards", () => {
  beforeEach(() => {
    db.deals = [
      {
        id: "deal-1",
        organization_id: "org-1",
        external_company_id: "comp-1",
        owner_user_id: "emp-1",
      },
    ];
    db.orders = [];
    db.order_line_items = [];
    db.shipments = [];
    mockQuoteState.status = "approved";
    vi.clearAllMocks();
  });

  it("blocks converting unapproved draft quotes, converts approved quotes into Draft Orders, and protects payment status & internal cost", async () => {
    mockQuoteState.status = "draft";
    await expect(
      createOrderFromQuotation("org-1", "emp-1", "employee", undefined, {
        quotation_id: "quote-1",
      })
    ).rejects.toThrow("Approved");

    mockQuoteState.status = "approved";
    const order = await createOrderFromQuotation("org-1", "emp-1", "employee", undefined, {
      quotation_id: "quote-1",
      alternative_id: "alt-1",
    });

    expect(order.orderStatus).toBe("draft_order");
    expect(order.shipmentSummaryStatus).toBe("not_started");
    expect(order.paymentSummaryStatus).toBe("pending");
    expect(order.customerPoRef).toBe("PO-8891");
    expect(order.lines[0].internalUnitCost).toBeNull(); // Employee cannot see internal cost

    const adminOrder = await getOrderById("org-1", order.id, {
      callerRole: "admin",
      callerPermissions: {
        canConfirmPayments: true,
        canViewInternalCosts: true,
        canApproveQuotations: true,
        maxDiscountPct: 100,
      },
    });
    expect(adminOrder.lines[0].internalUnitCost).toBe(14.2);

    // Employee cannot set payment_summary_status to paid
    await expect(
      updateOrder("org-1", "emp-1", "employee", undefined, order.id, {
        payment_summary_status: "paid",
      })
    ).rejects.toThrow(ForbiddenError);

    // Finance CAN confirm payment_summary_status without affecting orderStatus
    const financeUpdated = await updateOrder(
      "org-1",
      "fin-1",
      "finance",
      {
        canConfirmPayments: true,
        canViewInternalCosts: true,
        canApproveQuotations: false,
        maxDiscountPct: 0,
      },
      order.id,
      { payment_summary_status: "paid" }
    );
    expect(financeUpdated.paymentSummaryStatus).toBe("paid");
    expect(financeUpdated.orderStatus).toBe("draft_order");
  });
});
