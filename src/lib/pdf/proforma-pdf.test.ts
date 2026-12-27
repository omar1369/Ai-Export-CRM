import { describe, expect, it } from "vitest";
import { generateProformaInvoicePdfBuffer } from "./proforma-pdf";

describe("Proforma Invoice PDF Generator (Phase B)", () => {
  it("generates valid PDF with Regina PI numbering, deposit/balance schedule, and zero internal cost leakage", () => {
    const buf = generateProformaInvoicePdfBuffer({
      proformaNumber: "PI-202612-U9W8",
      orderNumber: "ORD-202612-U9W8",
      customerPoRef: "PO-ALNOOR-2027-001",
      issueDate: "2026-12-27",
      currencyCode: "USD",
      incoterm: "CFR",
      namedPlace: "Jeddah",
      paymentTerms: "30% deposit before production, 70% balance against shipping docs",
      confirmedProductionDate: "2027-03-01",
      confirmedDispatchDate: "2027-03-10",
      buyerName: "Tariq Al-Mansoor",
      companyName: "Al Noor Foods",
      sellerHeader: {
        legalName: "Regina Pasta Industries S.A.E.",
        taxId: "EG-SIM-1990-01",
        address: "Damietta Industrial Zone, Egypt",
        bankDetails: "IBAN-SIM-000",
      },
      lines: [
        {
          skuCode: "REG-SPAG-400",
          productName: "Spaghetti 400g",
          packagingFormat: "20 packs/carton",
          packSize: "400g",
          orderedQty: 2000,
          unit: "cartons",
          unitPrice: 10.8,
          discountPct: 0,
          taxPct: 0,
          lineTotal: 21600,
        },
        {
          skuCode: "REG-PENNE-400",
          productName: "Penne 400g",
          packagingFormat: "20 packs/carton",
          packSize: "400g",
          orderedQty: 2000,
          unit: "cartons",
          unitPrice: 10.8,
          discountPct: 0,
          taxPct: 0,
          lineTotal: 21600,
        },
      ],
      totalAmount: 43200,
      paymentSchedule: [
        {
          label: "Deposit (30%)",
          triggerLabel: "Order Confirmation",
          dueDate: "2027-02-25",
          expectedAmount: 12960,
        },
        {
          label: "Balance (70%)",
          triggerLabel: "Against B/L",
          dueDate: "2027-03-15",
          expectedAmount: 30240,
        },
      ],
    });

    const text = buf.toString("ascii");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("PI-202612-U9W8");
    expect(text).toContain("43200.00");
    expect(text).toContain("12960.00");
    expect(text).toContain("30240.00");
    expect(text).not.toContain("8.20");
    expect(text).not.toContain("32800");
    expect(text).not.toContain("grossMargin");
  });
});
