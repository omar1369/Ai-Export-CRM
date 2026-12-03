import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  computeCurrencyBuckets,
  confirmPaymentReceived,
  correctPaymentInstalment,
  createOrderPaymentSchedule,
  reportCustomerPaymentSent,
} from "./payments";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockPaymentDb {
  orders: Record<string, unknown>[];
  order_payment_schedules: Record<string, unknown>[];
  payment_instalments: Record<string, unknown>[];
  payment_events: Record<string, unknown>[];
}

const db: MockPaymentDb = {
  orders: [],
  order_payment_schedules: [],
  payment_instalments: [],
  payment_events: [],
};

function makeQuery(table: keyof MockPaymentDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  const getFiltered = () => {
    const rows = db[table].filter((r) => filters.every((f) => f(r)));
    if (table === "payment_instalments") {
      return rows.map((row) => ({
        ...row,
        order_payment_schedules:
          db.order_payment_schedules.find((s) => s.id === row.schedule_id) || null,
        orders: db.orders.find((o) => o.id === row.order_id) || null,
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
  from: vi.fn((table: keyof MockPaymentDb) => ({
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
          then: (resolve: (val: unknown) => void) =>
            resolve({ data: inserted, error: null }),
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

describe("M5 Payment Visibility Ledger & Finance RBAC", () => {
  beforeEach(() => {
    db.orders = [
      {
        id: "ord-usd",
        organization_id: "org-1",
        order_number: "ORD-USD-001",
        currency_code: "USD",
        order_status: "confirmed",
        payment_summary_status: "pending",
        owner_user_id: "emp-1",
      },
    ];
    db.order_payment_schedules = [];
    db.payment_instalments = [];
    db.payment_events = [];
    vi.clearAllMocks();
  });

  it("isolates currencies completely without conversion sums and separates outstanding vs overdue", () => {
    const summaries = computeCurrencyBuckets([
      {
        currencyCode: "USD",
        expectedAmount: 1000,
        customerReportedAmount: 1000,
        financeConfirmedAmount: null,
        status: "customer_reported",
        isOverdue: true,
      },
      {
        currencyCode: "USD",
        expectedAmount: 2000,
        customerReportedAmount: null,
        financeConfirmedAmount: 2000,
        status: "verified_paid",
        isOverdue: false,
      },
      {
        currencyCode: "EUR",
        expectedAmount: 500,
        customerReportedAmount: null,
        financeConfirmedAmount: null,
        status: "scheduled",
        isOverdue: false,
      },
    ]);

    expect(summaries).toHaveLength(2);
    const eur = summaries.find((s) => s.currencyCode === "EUR");
    const usd = summaries.find((s) => s.currencyCode === "USD");
    expect(eur?.outstandingTotal).toBe(500);
    expect(eur?.overdueTotal).toBe(0);
    expect(usd?.confirmedReceived).toBe(2000);
    expect(usd?.customerReportedPending).toBe(1000);
    expect(usd?.outstandingTotal).toBe(1000);
    expect(usd?.overdueTotal).toBe(1000);
  });

  it("separates Customer Reported Sent from Finance Confirmed Received and blocks non-Finance confirmation", async () => {
    const ledger = await createOrderPaymentSchedule("org-1", "emp-1", "employee", undefined, {
      order_id: "ord-usd",
      instalments: [
        {
          instalment_label: "30% Deposit",
          trigger_type: "order_confirmation",
          due_date: "2026-12-01",
          expected_amount: 3000,
        },
        {
          instalment_label: "70% Balance",
          trigger_type: "against_bl",
          due_date: "2026-12-28",
          expected_amount: 7000,
        },
      ],
    });

    const deposit = ledger.instalments[0];
    expect(deposit.status).toBe("scheduled");

    // Sales owner logs customer reported transfer sent -> allowed, does NOT verify receipt
    const reported = await reportCustomerPaymentSent(
      "org-1",
      "emp-1",
      "employee",
      deposit.id,
      {
        reported_amount: 3000,
        customer_reference: "MT103-991",
      }
    );
    expect(reported.status).toBe("customer_reported");
    expect(reported.financeConfirmedAt).toBeNull();

    // Employee and unpermitted Manager CANNOT confirm funds received
    await expect(
      confirmPaymentReceived("org-1", "emp-1", "employee", undefined, deposit.id, {
        confirmed_amount: 3000,
        finance_confirmation_reference: "FAKE-REF",
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      confirmPaymentReceived(
        "org-1",
        "mgr-1",
        "manager",
        {
          canConfirmPayments: false,
          canViewInternalCosts: true,
          canApproveQuotations: true,
          maxDiscountPct: 25,
        },
        deposit.id,
        {
          confirmed_amount: 3000,
          finance_confirmation_reference: "MGR-UNAUTH",
        }
      )
    ).rejects.toThrow(ForbiddenError);

    // Finance confirms receipt cleanly -> updates instalment & parent order payment_summary_status
    const confirmed = await confirmPaymentReceived(
      "org-1",
      "fin-1",
      "finance",
      {
        canConfirmPayments: true,
        canViewInternalCosts: true,
        canApproveQuotations: false,
        maxDiscountPct: 0,
      },
      deposit.id,
      {
        confirmed_amount: 3000,
        finance_confirmation_reference: "BANK-SETTLED-772",
      }
    );

    expect(confirmed.status).toBe("verified_paid");
    expect(confirmed.financeConfirmedAmount).toBe(3000);
    expect(db.orders[0].payment_summary_status).toBe("partial");
    expect(db.orders[0].order_status).toBe("confirmed"); // Independent axis preserved!

    // Correction audit event restricted to Finance/Admin
    await expect(
      correctPaymentInstalment("org-1", "emp-1", "employee", undefined, deposit.id, {
        event_type: "adjustment_correction",
        note: "Unauthorized edit attempt",
      })
    ).rejects.toThrow(ForbiddenError);

    const corrected = await correctPaymentInstalment(
      "org-1",
      "fin-1",
      "finance",
      undefined,
      deposit.id,
      {
        event_type: "reconciliation_logged",
        reconciliation_date: "2026-12-03",
        note: "Matched bank statement #2026-12A",
      }
    );
    expect(corrected.events.some((e) => e.eventType === "reconciliation_logged")).toBe(
      true
    );
  });
});
