import { z } from "zod";

export const EXPORT_DOCUMENT_TYPES = [
  "production_report",
  "booking_confirmation",
  "packing_list",
  "bill_of_lading",
  "certificate_of_origin",
  "health_certificate",
  "halal_certificate",
  "commercial_invoice",
  "other",
] as const;

export type ExportDocumentType = (typeof EXPORT_DOCUMENT_TYPES)[number];

export const STANDARD_CHECKLIST_TYPES: ExportDocumentType[] = [
  "production_report",
  "booking_confirmation",
  "packing_list",
  "bill_of_lading",
  "certificate_of_origin",
  "health_certificate",
  "halal_certificate",
  "commercial_invoice",
];

export const EXPORT_DOCUMENT_LABELS: Record<ExportDocumentType, string> = {
  production_report: "Production Report & Batch Numbers",
  booking_confirmation: "Shipping Line Booking Confirmation",
  packing_list: "Packing List",
  bill_of_lading: "Bill of Lading (B/L)",
  certificate_of_origin: "Certificate of Origin",
  health_certificate: "Health Certificate",
  halal_certificate: "Halal Certificate",
  commercial_invoice: "Commercial Invoice",
  other: "Other Export Document",
};

export const EXPORT_DOCUMENT_STATUSES = [
  "missing",
  "draft",
  "issued",
  "verified",
  "sent",
] as const;

export type ExportDocumentStatus = (typeof EXPORT_DOCUMENT_STATUSES)[number];

export const EXPORT_DOC_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const MAX_EXPORT_DOC_BYTES = 20 * 1024 * 1024;

export const CreateOrderDocumentSchema = z.object({
  document_type: z.enum(EXPORT_DOCUMENT_TYPES),
  title: z.string().trim().min(2, "Title is required").max(200),
  shipment_id: z.string().uuid().nullable().optional(),
  status: z.enum(EXPORT_DOCUMENT_STATUSES).default("draft"),
  document_number: z.string().trim().max(120).nullable().optional(),
  issued_date: z.string().nullable().optional(),
  declared_buyer_name: z.string().trim().max(200).nullable().optional(),
  declared_total_qty: z.coerce.number().nonnegative().nullable().optional(),
  declared_weight_kg: z.coerce.number().nonnegative().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const UpdateOrderDocumentSchema = z.object({
  status: z.enum(EXPORT_DOCUMENT_STATUSES).optional(),
  document_number: z.string().trim().max(120).nullable().optional(),
  issued_date: z.string().nullable().optional(),
  declared_buyer_name: z.string().trim().max(200).nullable().optional(),
  declared_total_qty: z.coerce.number().nonnegative().nullable().optional(),
  declared_weight_kg: z.coerce.number().nonnegative().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  verify: z.boolean().optional(),
});

export function validateExportDocSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  if (mimeType === "application/pdf") {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (mimeType === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

/**
 * Cross-checks declared export document metadata against the parent order to catch
 * costly shipping mistakes (wrong buyer name, wrong carton/unit total) before dispatch.
 */
export function evaluateDocumentConsistency(params: {
  orderBuyerName: string | null;
  orderTotalQty: number;
  declaredBuyerName: string | null;
  declaredTotalQty: number | null;
  documentNumber: string | null;
  hasFile: boolean;
}): string[] {
  const warnings: string[] = [];
  if (!params.hasFile) {
    warnings.push("No document file attached yet.");
  }
  if (!params.documentNumber?.trim()) {
    warnings.push("Document reference number is missing.");
  }
  if (params.declaredBuyerName?.trim() && params.orderBuyerName?.trim()) {
    const expected = params.orderBuyerName.trim().toLowerCase();
    const declared = params.declaredBuyerName.trim().toLowerCase();
    if (!declared.includes(expected) && !expected.includes(declared)) {
      warnings.push(
        `Buyer name mismatch: document declares "${params.declaredBuyerName.trim()}", order expects "${params.orderBuyerName.trim()}".`
      );
    }
  }
  if (params.declaredTotalQty !== null && params.declaredTotalQty !== undefined) {
    const diff = Math.abs(params.declaredTotalQty - params.orderTotalQty);
    if (diff > 0.01) {
      warnings.push(
        `Quantity mismatch: document declares ${params.declaredTotalQty}, order total is ${params.orderTotalQty}.`
      );
    }
  }
  return warnings;
}
