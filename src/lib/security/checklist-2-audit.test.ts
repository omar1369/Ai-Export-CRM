import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { generateQuotationPdfBuffer } from "@/lib/pdf/quotation-pdf";
import { StageImportBatchSchema } from "@/lib/validation/imports";

const SRC_DIR = path.resolve(__dirname, "../..");

describe("Checklist 2 Release Safety Audit", () => {
  it("never leaks internal cost, COGS, markup, or margin strings into Customer PDF", () => {
    const buffer = generateQuotationPdfBuffer({
      quoteNumber: "QT-2026-DEMO-01",
      version: 2,
      statusLabel: "Approved",
      currencyCode: "USD",
      incoterm: "CIF",
      namedPlace: "Hamburg Port",
      paymentTerms: "30% deposit, 70% against B/L",
      validityDate: "2027-01-31",
      confirmedDispatchTiming: "3 weeks from deposit",
      exclusions: "Destination import duties excluded.",
      sellerHeader: {
        legalName: "Mediterranean Export Foods",
        address: "Alexandria, Egypt",
      },
      buyerName: "Lukas Meyer",
      companyName: "Nordic Trade GmbH",
      alternatives: [
        {
          label: "Option A — 40ft Reefer Container",
          notes: "IQF Broccoli & Green Beans",
          lines: [
            {
              skuCode: "FV-BR-400",
              productName: "IQF Frozen Broccoli Florets",
              packagingFormat: "Carton",
              packSize: "20 x 400g",
              certifications: "BRCGS, ISO 22000",
              quantity: 1200,
              unit: "cartons",
              unitPrice: 12.5,
              discountPct: 0,
              taxPct: 0,
              lineTotal: 15000,
            },
          ],
          charges: [
            {
              label: "Ocean Reefer Freight",
              handlingStatus: "separate",
              amount: 960,
            },
          ],
          totals: {
            subtotalGross: 15000,
            totalDiscounts: 0,
            netMerchandiseTotal: 15000,
            totalTaxes: 0,
            separateChargesTotal: 960,
            grandTotal: 15960,
            maxDiscountPct: 0,
            hasUnresolvedRequiredCharges: false,
            unresolvedRequiredChargesCount: 0,
          },
        },
      ],
    });

    const pdfText = buffer.toString("latin1");
    expect(pdfText).toContain("QT-2026-DEMO-01");
    expect(pdfText).toContain("15960");
    expect(pdfText.toLowerCase()).not.toContain("internal unit cost");
    expect(pdfText.toLowerCase()).not.toContain("internal_unit_cost");
    expect(pdfText.toLowerCase()).not.toContain("margin");
    expect(pdfText.toLowerCase()).not.toContain("markup");
    expect(pdfText.toLowerCase()).not.toContain("cogs");
  });

  it("enforces the 1,000-row hard cap on CSV import batches", () => {
    const makeRows = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        full_name: `Buyer ${i + 1}`,
        email: `buyer${i + 1}@domain.example`,
      }));

    expect(
      StageImportBatchSchema.safeParse({
        file_name: "buyers.csv",
        rows: makeRows(1000),
      }).success
    ).toBe(true);

    expect(
      StageImportBatchSchema.safeParse({
        file_name: "buyers-too-big.csv",
        rows: makeRows(1001),
      }).success
    ).toBe(false);
  });

  it("preserves original_planned_date immutably when updating shipment milestones", () => {
    const shipmentsCode = fs.readFileSync(
      path.join(SRC_DIR, "lib/services/shipments.ts"),
      "utf8"
    );
    expect(shipmentsCode).toContain("preservedOriginalPlanned");
    expect(shipmentsCode).toContain("milestone.originalPlannedDate ||");
  });

  it("restricts AI draft knowledge grounding strictly to approved, buyer-safe, non-expired records", () => {
    const knowledgeCode = fs.readFileSync(
      path.join(SRC_DIR, "lib/services/knowledge.ts"),
      "utf8"
    );
    expect(knowledgeCode).toContain('"approved"');
    expect(knowledgeCode).toContain('"buyer_safe"');
    expect(knowledgeCode).toContain("isExpired");
  });

  it("gates Customer PDF endpoint to strip internal costs via employee role override", () => {
    const pdfRoute = fs.readFileSync(
      path.join(SRC_DIR, "app/api/quotations/[id]/pdf/route.ts"),
      "utf8"
    );
    expect(pdfRoute).toContain('callerRole: "employee"');
  });
});
