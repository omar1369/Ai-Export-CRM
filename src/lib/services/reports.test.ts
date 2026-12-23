import { describe, it, expect } from "vitest";
import { computeExportReportsMetrics } from "./reports";

describe("computeExportReportsMetrics", () => {
  it("calculates win rate, quote-to-order rate, avg days to order, and keeps currencies separate", () => {
    const result = computeExportReportsMetrics({
      range: "90d",
      deals: [
        {
          id: "d1",
          stage: "won",
          expectedValue: 20000,
          currencyCode: "USD",
          countryCode: "DE",
          createdAt: "2026-11-01T00:00:00Z",
        },
        {
          id: "d2",
          stage: "lost",
          expectedValue: 15000,
          currencyCode: "EUR",
          countryCode: "DE",
          createdAt: "2026-11-05T00:00:00Z",
        },
        {
          id: "d3",
          stage: "quotation_sent",
          expectedValue: 10000,
          currencyCode: "EUR",
          countryCode: "AE",
          createdAt: "2026-11-10T00:00:00Z",
        },
      ],
      quotes: [
        {
          id: "q1",
          status: "accepted",
          currencyCode: "USD",
          lines: [{ productName: "Frozen Broccoli", lineTotal: 20000 }],
        },
        {
          id: "q2",
          status: "sent",
          currencyCode: "EUR",
          lines: [{ productName: "Frozen Broccoli", lineTotal: 10000 }],
        },
        {
          id: "q3",
          status: "draft",
          currencyCode: "USD",
          lines: [{ productName: "Canned Beans", lineTotal: 5000 }],
        },
      ],
      orders: [
        {
          id: "o1",
          dealId: "d1",
          quotationId: "q1",
          createdAt: "2026-11-11T00:00:00Z",
        },
      ],
    });

    expect(result.winRatePct).toBe(50);
    expect(result.quoteToOrderRatePct).toBe(50);
    expect(result.avgDaysToOrder).toBe(10);

    // Active pipeline strictly separates USD and EUR (never summed into 30000)
    expect(result.activePipelineByCurrency).toEqual([
      { currencyCode: "USD", amount: 20000, count: 1 },
      { currencyCode: "EUR", amount: 10000, count: 1 },
    ]);

    const broccoli = result.quotesByProduct.find(
      (p) => p.productName === "Frozen Broccoli"
    );
    expect(broccoli?.quoteCount).toBe(2);
    expect(broccoli?.totalsByCurrency).toHaveLength(2);
  });

  it("handles empty workspaces cleanly without NaN or divide-by-zero", () => {
    const empty = computeExportReportsMetrics({
      range: "30d",
      deals: [],
      quotes: [],
      orders: [],
    });
    expect(empty.winRatePct).toBeNull();
    expect(empty.quoteToOrderRatePct).toBeNull();
    expect(empty.avgDaysToOrder).toBeNull();
    expect(empty.pipelineByCountry).toEqual([]);
    expect(empty.quotesByProduct).toEqual([]);
  });
});
