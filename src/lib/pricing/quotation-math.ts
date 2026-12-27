export type ChargeHandlingStatus =
  | "included"
  | "separate"
  | "excluded"
  | "awaiting_confirmation";

export interface QuotationLineMathInput {
  quantity: number;
  unitPrice: number;
  discountPct?: number;
  taxPct?: number;
  internalUnitCost?: number | null;
}

export interface QuotationChargeMathInput {
  handlingStatus: ChargeHandlingStatus;
  isRequired: boolean;
  amount: number;
}

export interface CalculatedLineResult {
  grossLine: number;
  discountAmount: number;
  netBeforeTax: number;
  taxAmount: number;
  lineTotal: number;
}

export interface InternalMarginSummary {
  totalInternalCost: number;
  grossProfit: number;
  /** (grossProfit / totalInternalCost) * 100 — null when totalInternalCost === 0 */
  markupPct: number | null;
  /** (grossProfit / netMerchandiseTotal) * 100 — null when netMerchandiseTotal === 0 */
  grossMarginPct: number | null;
  hasMissingCosts: boolean;
}

export interface AlternativeTotalsSummary {
  subtotalGross: number;
  totalDiscounts: number;
  netMerchandiseTotal: number;
  totalTaxes: number;
  separateChargesTotal: number;
  grandTotal: number;
  maxDiscountPct: number;
  hasUnresolvedRequiredCharges: boolean;
  unresolvedRequiredChargesCount: number;
  internalMargin: InternalMarginSummary | null;
}

/**
 * Deterministic 2-decimal currency rounding using fixed epsilon adjustment
 * to eliminate IEEE 754 floating-point drift (never AI math).
 */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round((Math.abs(value) + 1e-9) * 100)) / 100;
}

export function calculateLineItemTotals(
  input: QuotationLineMathInput
): CalculatedLineResult {
  const qty = Math.max(0, Number(input.quantity) || 0);
  const price = Math.max(0, Number(input.unitPrice) || 0);
  const discPct = Math.min(100, Math.max(0, Number(input.discountPct) || 0));
  const taxPct = Math.min(100, Math.max(0, Number(input.taxPct) || 0));

  const grossLine = roundCurrency(qty * price);
  const discountAmount = roundCurrency(grossLine * (discPct / 100));
  const netBeforeTax = roundCurrency(grossLine - discountAmount);
  const taxAmount = roundCurrency(netBeforeTax * (taxPct / 100));
  const lineTotal = roundCurrency(netBeforeTax + taxAmount);

  return {
    grossLine,
    discountAmount,
    netBeforeTax,
    taxAmount,
    lineTotal,
  };
}

export function calculateAlternativeSummary(params: {
  lines: QuotationLineMathInput[];
  charges: QuotationChargeMathInput[];
  includeInternalCosts: boolean;
}): AlternativeTotalsSummary {
  let subtotalGross = 0;
  let totalDiscounts = 0;
  let netMerchandiseTotal = 0;
  let totalTaxes = 0;
  let maxDiscountPct = 0;

  let totalInternalCost = 0;
  let hasMissingCosts = false;

  for (const line of params.lines) {
    const calc = calculateLineItemTotals(line);
    subtotalGross = roundCurrency(subtotalGross + calc.grossLine);
    totalDiscounts = roundCurrency(totalDiscounts + calc.discountAmount);
    netMerchandiseTotal = roundCurrency(netMerchandiseTotal + calc.netBeforeTax);
    totalTaxes = roundCurrency(totalTaxes + calc.taxAmount);

    const disc = Math.min(100, Math.max(0, Number(line.discountPct) || 0));
    if (disc > maxDiscountPct) maxDiscountPct = disc;

    if (params.includeInternalCosts) {
      if (line.internalUnitCost === null || line.internalUnitCost === undefined) {
        hasMissingCosts = true;
      } else {
        const lineCost = roundCurrency(
          Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.internalUnitCost) || 0)
        );
        totalInternalCost = roundCurrency(totalInternalCost + lineCost);
      }
    }
  }

  let separateChargesTotal = 0;
  let includedChargesCost = 0;
  let unresolvedRequiredChargesCount = 0;

  for (const ch of params.charges) {
    const chAmount = Math.max(0, Number(ch.amount) || 0);
    if (ch.handlingStatus === "separate") {
      separateChargesTotal = roundCurrency(separateChargesTotal + chAmount);
    } else if (ch.handlingStatus === "included") {
      includedChargesCost = roundCurrency(includedChargesCost + chAmount);
    }
    if (ch.isRequired && ch.handlingStatus === "awaiting_confirmation") {
      unresolvedRequiredChargesCount += 1;
    }
  }

  const grandTotal = roundCurrency(netMerchandiseTotal + totalTaxes + separateChargesTotal);

  let internalMargin: InternalMarginSummary | null = null;
  if (params.includeInternalCosts) {
    // Total revenue excluding taxes (merchandise + separately billed freight/charges)
    const revenueExTax = roundCurrency(netMerchandiseTotal + separateChargesTotal);
    // Direct cost includes product COGS + separately passed-through charges + charges absorbed inside unit price (e.g. CFR)
    const totalDirectCost = roundCurrency(
      totalInternalCost + separateChargesTotal + includedChargesCost
    );
    const grossProfit = roundCurrency(revenueExTax - totalDirectCost);
    const markupPct =
      totalDirectCost > 0
        ? roundCurrency((grossProfit / totalDirectCost) * 100)
        : null;
    const grossMarginPct =
      revenueExTax > 0
        ? roundCurrency((grossProfit / revenueExTax) * 100)
        : null;

    internalMargin = {
      totalInternalCost,
      grossProfit,
      markupPct,
      grossMarginPct,
      hasMissingCosts,
    };
  }

  return {
    subtotalGross,
    totalDiscounts,
    netMerchandiseTotal,
    totalTaxes,
    separateChargesTotal,
    grandTotal,
    maxDiscountPct: roundCurrency(maxDiscountPct),
    hasUnresolvedRequiredCharges: unresolvedRequiredChargesCount > 0,
    unresolvedRequiredChargesCount,
    internalMargin,
  };
}
