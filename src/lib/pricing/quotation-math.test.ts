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

  it("REG-P06-T01: computes CFR gross margin accurately with separate sea freight", () => {
    // 2,000 cartons x $10.00 FOB = $20,000 + $2,400 separate freight = $22,400 CFR
    // COGS = 2,000 x $8.20 = $16,400; Profit = $3,600; Gross margin = 3600 / 22400 = 16.07%
    const summary = calculateAlternativeSummary({
      lines: [
        { quantity: 1000, unitPrice: 10, internalUnitCost: 8.2 },
        { quantity: 1000, unitPrice: 10, internalUnitCost: 8.2 },
      ],
      charges: [{ handlingStatus: "separate", isRequired: true, amount: 2400 }],
      includeInternalCosts: true,
    });

    expect(summary.grandTotal).toBe(22400);
    expect(summary.internalMargin?.totalInternalCost).toBe(16400);
    expect(summary.internalMargin?.grossProfit).toBe(3600);
    expect(summary.internalMargin?.grossMarginPct).toBe(16.07);
  });

  it("REG-P07-T03: computes CFR gross margin accurately when freight is included in unit price", () => {
    // Option A: 2,000 cartons x $10.50 CFR = $21,000; $2,400 freight included; COGS $16,400
    // Profit = $21,000 - $16,400 - $2,400 = $2,200; Margin = 10.48% (below 12% floor)
    const optA = calculateAlternativeSummary({
      lines: [
        { quantity: 1000, unitPrice: 10.5, internalUnitCost: 8.2 },
        { quantity: 1000, unitPrice: 10.5, internalUnitCost: 8.2 },
      ],
      charges: [{ handlingStatus: "included", isRequired: true, amount: 2400 }],
      includeInternalCosts: true,
    });

    expect(optA.grandTotal).toBe(21000);
    expect(optA.internalMargin?.grossProfit).toBe(2200);
    expect(optA.internalMargin?.grossMarginPct).toBe(10.48);

    // Option B: 4,000 cartons x $10.80 CFR = $43,200; $4,800 freight included; COGS $32,800
    // Profit = $43,200 - $32,800 - $4,800 = $5,600; Margin = 12.96% (above 12% floor)
    const optB = calculateAlternativeSummary({
      lines: [
        { quantity: 2000, unitPrice: 10.8, internalUnitCost: 8.2 },
        { quantity: 2000, unitPrice: 10.8, internalUnitCost: 8.2 },
      ],
      charges: [{ handlingStatus: "included", isRequired: true, amount: 4800 }],
      includeInternalCosts: true,
    });

    expect(optB.grandTotal).toBe(43200);
    expect(optB.internalMargin?.grossProfit).toBe(5600);
    expect(optB.internalMargin?.grossMarginPct).toBe(12.96);
  });
});
