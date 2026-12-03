import { describe, it, expect } from "vitest";
import {
  roundCurrency,
  calculateLineItemTotals,
  calculateAlternativeSummary,
} from "./quotation-math";

describe("Deterministic Quotation Pricing & Margin Engine (M3)", () => {
  it("rounds floating-point edge values accurately without IEEE 754 drift", () => {
    expect(roundCurrency(1.005)).toBe(1.01);
    expect(roundCurrency(12.345)).toBe(12.35);
    expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
  });

  it("computes exact line totals with discounts and taxes", () => {
    const line = calculateLineItemTotals({
      quantity: 120,
      unitPrice: 14.55,
      discountPct: 5,
      taxPct: 14,
    });
    // 120 * 14.55 = 1746.00; 5% disc = 87.30; net = 1658.70; 14% tax = 232.22; total = 1890.92
    expect(line.grossLine).toBe(1746);
    expect(line.discountAmount).toBe(87.3);
    expect(line.netBeforeTax).toBe(1658.7);
    expect(line.taxAmount).toBe(232.22);
    expect(line.lineTotal).toBe(1890.92);
  });

  it("adds ONLY 'separate' charges to customer total and blocks when required charges await confirmation", () => {
    const summary = calculateAlternativeSummary({
      lines: [{ quantity: 10, unitPrice: 100, discountPct: 0, taxPct: 0 }],
      charges: [
        { handlingStatus: "included", isRequired: true, amount: 250 },
        { handlingStatus: "separate", isRequired: true, amount: 300 },
        { handlingStatus: "excluded", isRequired: false, amount: 100 },
        { handlingStatus: "awaiting_confirmation", isRequired: true, amount: 0 },
      ],
      includeInternalCosts: false,
    });

    expect(summary.netMerchandiseTotal).toBe(1000);
    expect(summary.separateChargesTotal).toBe(300);
    expect(summary.grandTotal).toBe(1300);
    expect(summary.hasUnresolvedRequiredCharges).toBe(true);
    expect(summary.unresolvedRequiredChargesCount).toBe(1);
    expect(summary.internalMargin).toBeNull();
  });

  it("distinguishes Markup % vs Gross Margin % accurately when internal costs are authorized", () => {
    // Cost = 800, Net Price = 1000 -> Profit = 200 -> Markup = 25%, Gross Margin = 20%
    const summary = calculateAlternativeSummary({
      lines: [{ quantity: 10, unitPrice: 100, internalUnitCost: 80 }],
      charges: [],
      includeInternalCosts: true,
    });

    expect(summary.internalMargin).not.toBeNull();
    expect(summary.internalMargin?.totalInternalCost).toBe(800);
    expect(summary.internalMargin?.grossProfit).toBe(200);
    expect(summary.internalMargin?.markupPct).toBe(25);
    expect(summary.internalMargin?.grossMarginPct).toBe(20);
  });
});
