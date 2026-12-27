import { describe, expect, it } from "vitest";
import { computePilotScorecard, computeTradeFairRoi } from "./pilot-events";

describe("Pilot Scorecard & Trade-Fair ROI Attribution (Phase C)", () => {
  it("computes multi-currency trade-fair ROI and same-currency cost coverage cleanly", () => {
    const rows = computeTradeFairRoi({
      events: [
        {
          id: "ev-gulfood",
          name: "Gulfood 2027",
          location: "Dubai, UAE",
          startDate: "2027-02-01",
          endDate: "2027-02-05",
          budgetCost: 40000,
          currencyCode: "USD",
        },
      ],
      contacts: [
        { id: "c1", exhibitionName: "gulfood 2027" },
        { id: "c2", tradeEventId: "ev-gulfood" },
        { id: "c3", exhibitionName: "Other Show" },
      ],
      deals: [
        { id: "d1", tradeEventId: "ev-gulfood" },
        { id: "d2", tradeEventId: "ev-other" },
      ],
      quotes: [
        { id: "q1", dealId: "d1", status: "accepted" },
        { id: "q2", dealId: "d1", status: "draft" },
        { id: "q3", dealId: "d2", status: "sent" },
      ],
      orders: [
        { id: "o1", dealId: "d1", currencyCode: "USD", totalAmount: 210000 },
        { id: "o2", dealId: "d1", currencyCode: "EUR", totalAmount: 50000 },
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].contactsCount).toBe(2);
    expect(rows[0].quotesCount).toBe(1);
    expect(rows[0].ordersCount).toBe(2);
    // Strict multi-currency isolation: never sums USD + EUR together
    expect(rows[0].orderTotalsByCurrency).toEqual([
      { currencyCode: "USD", amount: 210000 },
      { currencyCode: "EUR", amount: 50000 },
    ]);
    // Same-currency USD coverage: 210,000 / 40,000 = 525%
    expect(rows[0].costCoveragePct).toBe(525);
  });

  it("evaluates pilot targets honestly without fabricating missing actuals", () => {
    const scorecard = computePilotScorecard({
      targets: [
        { metricKey: "first_reply_hours", baselineValue: 38, targetValue: 24, notes: null },
        { metricKey: "quote_turnaround_hours", baselineValue: 72, targetValue: 24, notes: null },
        { metricKey: "quote_win_rate_pct", baselineValue: 12, targetValue: 17, notes: null },
      ],
      actuals: {
        first_reply_hours: { value: null, sampleCount: 0 },
        quote_turnaround_hours: { value: 2, sampleCount: 5 },
        quote_win_rate_pct: { value: 19, sampleCount: 10 },
      },
    });

    const firstReply = scorecard.find((r) => r.metricKey === "first_reply_hours");
    const quoteTime = scorecard.find((r) => r.metricKey === "quote_turnaround_hours");
    const winRate = scorecard.find((r) => r.metricKey === "quote_win_rate_pct");

    expect(firstReply?.actualValue).toBeNull();
    expect(firstReply?.targetMet).toBeNull();
    expect(quoteTime?.targetMet).toBe(true);
    expect(winRate?.targetMet).toBe(true);
  });
});
