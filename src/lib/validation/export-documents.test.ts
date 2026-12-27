import { describe, expect, it } from "vitest";
import {
  evaluateDocumentConsistency,
  validateExportDocSignature,
} from "./export-documents";

describe("Export Document Checklist Validation (Phase B)", () => {
  it("flags buyer name mismatch, quantity mismatch, missing number, and missing file", () => {
    const warnings = evaluateDocumentConsistency({
      orderBuyerName: "Al Noor Foods",
      orderTotalQty: 4000,
      declaredBuyerName: "Different Buyer LLC",
      declaredTotalQty: 3800,
      documentNumber: null,
      hasFile: false,
    });

    expect(warnings.some((w) => w.includes("No document file"))).toBe(true);
    expect(warnings.some((w) => w.includes("reference number is missing"))).toBe(true);
    expect(warnings.some((w) => w.includes("Buyer name mismatch"))).toBe(true);
    expect(warnings.some((w) => w.includes("Quantity mismatch"))).toBe(true);
  });

  it("returns zero warnings when metadata matches order cleanly", () => {
    const warnings = evaluateDocumentConsistency({
      orderBuyerName: "Al Noor Foods",
      orderTotalQty: 4000,
      declaredBuyerName: "Al Noor Foods Co. — Jeddah",
      declaredTotalQty: 4000,
      documentNumber: "BL-2027-001",
      hasFile: true,
    });
    expect(warnings).toHaveLength(0);
  });

  it("validates PDF and PNG magic bytes and rejects spoofed buffers", () => {
    expect(validateExportDocSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), "application/pdf")).toBe(true);
    expect(validateExportDocSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]), "image/png")).toBe(true);
    expect(validateExportDocSignature(new Uint8Array([0x00, 0x01, 0x02, 0x03]), "application/pdf")).toBe(false);
  });
});
