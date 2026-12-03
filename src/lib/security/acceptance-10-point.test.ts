import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  canApproveQuotations,
  canConfirmPayments,
  canDeleteContact,
  canEditContact,
  canPublishKnowledge,
  canViewInternalCosts,
  getDefaultPermissionsForRole,
} from "@/lib/auth/permissions";
import { calculateAlternativeSummary } from "@/lib/pricing/quotation-math";
import { computeCurrencyBuckets } from "@/lib/services/payments";

const ROOT = path.resolve(__dirname, "../../..");

describe("M6 10-Point Architectural & Security Verification Suite", () => {
  it("Gate 1: enforces Row-Level Security and tenant org scoping across M0-M5 migrations", () => {
    const mFiles = fs
      .readdirSync(path.join(ROOT, "supabase/migrations"))
      .filter((f) => f.endsWith(".sql"));

    expect(mFiles.length).toBeGreaterThanOrEqual(11);
    const m0ToM5 = mFiles.filter((f) => f.startsWith("20261203"));
    for (const file of m0ToM5) {
      const sql = fs.readFileSync(
        path.join(ROOT, "supabase/migrations", file),
        "utf8"
      );
      expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
      expect(sql).toContain("get_user_org_ids()");
    }
  });

  it("Gate 2: enforces role boundaries on payments, internal costs, approvals, knowledge, and contact ownership", () => {
    const empPerms = getDefaultPermissionsForRole("employee");
    const mgrPerms = getDefaultPermissionsForRole("manager");
    const finPerms = getDefaultPermissionsForRole("finance");
    const admPerms = getDefaultPermissionsForRole("admin");

    expect(
      canEditContact({ callerRole: "employee", callerUserId: "u1", assignedToUserId: "u1" })
    ).toBe(true);
    expect(
      canEditContact({ callerRole: "employee", callerUserId: "u1", assignedToUserId: "u2" })
    ).toBe(false);
    expect(
      canEditContact({ callerRole: "manager", callerUserId: "m1", assignedToUserId: "u2" })
    ).toBe(true);

    expect(canDeleteContact("employee")).toBe(false);
    expect(canPublishKnowledge("employee")).toBe(false);
    expect(canPublishKnowledge("manager")).toBe(true);

    expect(canConfirmPayments("employee", empPerms)).toBe(false);
    expect(canConfirmPayments("manager", mgrPerms)).toBe(false);
    expect(canConfirmPayments("finance", finPerms)).toBe(true);
    expect(canConfirmPayments("admin", admPerms)).toBe(true);

    expect(canViewInternalCosts("employee", empPerms)).toBe(false);
    expect(canViewInternalCosts("finance", finPerms)).toBe(true);
    expect(canApproveQuotations("employee", empPerms)).toBe(false);
    expect(canApproveQuotations("manager", mgrPerms)).toBe(true);
  });

  it("Gate 3 & 4: calculates deterministic markup vs gross margin separately and hides internal costs when unauthorized", () => {
    const hidden = calculateAlternativeSummary({
      lines: [
        {
          quantity: 10,
          unitPrice: 100,
          discountPct: 0,
          taxPct: 0,
          internalUnitCost: 60,
        },
      ],
      charges: [],
      includeInternalCosts: false,
    });
    expect(hidden.netMerchandiseTotal).toBe(1000);
    expect(hidden.internalMargin).toBeNull();

    const visible = calculateAlternativeSummary({
      lines: [
        {
          quantity: 10,
          unitPrice: 100,
          discountPct: 0,
          taxPct: 0,
          internalUnitCost: 60,
        },
      ],
      charges: [],
      includeInternalCosts: true,
    });
    // Profit = 400; Cost = 600 -> Markup = 66.67%; Gross Margin = 40%
    expect(visible.internalMargin?.totalInternalCost).toBe(600);
    expect(visible.internalMargin?.grossProfit).toBe(400);
    expect(visible.internalMargin?.markupPct).toBe(66.67);
    expect(visible.internalMargin?.grossMarginPct).toBe(40);
  });

  it("Gate 5 & 6: preserves append-only immutability on audit history tables in SQL GRANTs & RLS", () => {
    const m4Sql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/20261203000012_m4_orders_and_shipments.sql"),
      "utf8"
    );
    const m5Sql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/20261203000013_m5_payment_visibility.sql"),
      "utf8"
    );

    expect(m4Sql).toContain(
      "GRANT SELECT, INSERT ON public.milestone_date_history TO authenticated;"
    );
    expect(m5Sql).toContain(
      "GRANT SELECT, INSERT ON public.payment_events TO authenticated;"
    );
  });

  it("Gate 7: isolates multi-currency ledgers without unapproved FX summing", () => {
    const buckets = computeCurrencyBuckets([
      {
        currencyCode: "USD",
        expectedAmount: 1000,
        customerReportedAmount: null,
        financeConfirmedAmount: 400,
        status: "partially_paid",
        isOverdue: false,
      },
      {
        currencyCode: "EUR",
        expectedAmount: 500,
        customerReportedAmount: 500,
        financeConfirmedAmount: null,
        status: "customer_reported",
        isOverdue: true,
      },
    ]);

    expect(buckets).toHaveLength(2);
    expect(buckets.map((b) => b.currencyCode)).toEqual(["EUR", "USD"]);
  });

  it("Gate 8: ensures zero pilot-tenant hardcoding and keeps store: false on tenant AI interactions", () => {
    const geminiTs = fs.readFileSync(
      path.join(ROOT, "src/lib/ai/gemini.ts"),
      "utf8"
    );
    expect(geminiTs).toContain("store: false");
    expect(geminiTs).not.toMatch(/regina/i);

    const pricingMath = fs.readFileSync(
      path.join(ROOT, "src/lib/pricing/quotation-math.ts"),
      "utf8"
    );
    expect(pricingMath).not.toMatch(/regina/i);
  });

  it("Gate 9 & 10: ensures client components never bundle server authorization.ts (next/headers)", () => {
    const clientDirs = [
      path.join(ROOT, "src/components/quotations"),
      path.join(ROOT, "src/components/artworks"),
      path.join(ROOT, "src/components/orders"),
      path.join(ROOT, "src/components/shipments"),
      path.join(ROOT, "src/components/payments"),
      path.join(ROOT, "src/components/dashboard"),
    ];

    for (const dir of clientDirs) {
      for (const file of fs.readdirSync(dir)) {
        const content = fs.readFileSync(path.join(dir, file), "utf8");
        if (content.startsWith('"use client"')) {
          expect(content).not.toContain("@/lib/auth/authorization");
        }
      }
    }
  });
});
