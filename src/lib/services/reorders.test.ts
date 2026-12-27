import { describe, expect, it } from "vitest";
import { evaluateReorderOpportunities } from "./reorders";

describe("Buying-Cycle Reorder Prompts (Phase D)", () => {
  it("flags Al Noor Foods when configured 30-day cycle is due within 7 days", () => {
    const res = evaluateReorderOpportunities({
      companies: [{ id: "comp-alnoor", name: "Al Noor Foods", reorderCycleDays: 30 }],
      orders: [
        {
          id: "ord-1",
          orderNumber: "ORD-202703-001",
          companyId: "comp-alnoor",
          dealId: "deal-1",
          orderDate: "2027-03-01",
          currencyCode: "USD",
          totalAmount: 43200,
          orderStatus: "closed",
        },
      ],
      now: new Date("2027-03-26T00:00:00Z"),
      lookaheadDays: 7,
    });

    expect(res).toHaveLength(1);
    expect(res[0].cycleSource).toBe("configured");
    expect(res[0].daysUntilDue).toBe(5);
    expect(res[0].isOverdue).toBe(false);
    expect(res[0].expectedReorderDate).toBe("2027-03-31");
  });

  it("infers median cadence from 2+ non-cancelled orders and skips too-early accounts", () => {
    const res = evaluateReorderOpportunities({
      companies: [
        { id: "comp-due", name: "Repeat Buyer Co" },
        { id: "comp-early", name: "Fresh Order Co", reorderCycleDays: 60 },
      ],
      orders: [
        {
          id: "o1",
          orderNumber: "ORD-1",
          companyId: "comp-due",
          dealId: "d1",
          orderDate: "2027-01-01",
          currencyCode: "USD",
          totalAmount: 20000,
          orderStatus: "closed",
        },
        {
          id: "o2",
          orderNumber: "ORD-2",
          companyId: "comp-due",
          dealId: "d1",
          orderDate: "2027-01-31",
          currencyCode: "USD",
          totalAmount: 20000,
          orderStatus: "closed",
        },
        {
          id: "o3",
          orderNumber: "ORD-3",
          companyId: "comp-early",
          dealId: "d2",
          orderDate: "2027-02-20",
          currencyCode: "EUR",
          totalAmount: 15000,
          orderStatus: "confirmed",
        },
      ],
      now: new Date("2027-03-04T00:00:00Z"),
      lookaheadDays: 7,
    });

    expect(res).toHaveLength(1);
    expect(res[0].companyName).toBe("Repeat Buyer Co");
    expect(res[0].cycleDays).toBe(30);
    expect(res[0].cycleSource).toBe("inferred_from_orders");
    expect(res[0].isOverdue).toBe(true);
  });
});
