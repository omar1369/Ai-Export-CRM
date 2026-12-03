import { z } from "zod";

export const QUOTATION_STATUSES = [
  "draft",
  "pending_approval",
  "approved",
  "sent",
  "accepted",
  "declined",
  "expired",
  "superseded",
] as const;

export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const QUOTATION_STATUS_LABELS: Record<QuotationStatus, string> = {
  draft: "Draft",
  pending_approval: "Pending Approval",
  approved: "Approved",
  sent: "Sent",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  superseded: "Superseded",
};

export const CHARGE_TYPES = [
  "freight",
  "insurance",
  "packaging",
  "inspection",
  "documentation",
  "other",
] as const;

export type QuotationChargeType = (typeof CHARGE_TYPES)[number];

export const CHARGE_HANDLING_STATUSES = [
  "included",
  "separate",
  "excluded",
  "awaiting_confirmation",
] as const;

export type ChargeHandlingStatus = (typeof CHARGE_HANDLING_STATUSES)[number];

export const CreatePriceListSchema = z.object({
  name: z.string().trim().min(2, "Price list name is required").max(150),
  currency_code: z.string().trim().length(3).default("USD"),
  default_incoterm: z.string().trim().min(2).max(20).default("FOB"),
  effective_from: z.string().nullable().optional(),
  effective_to: z.string().nullable().optional(),
});

export const CreatePriceListItemSchema = z.object({
  knowledge_item_id: z.string().uuid().nullable().optional(),
  sku_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().min(1, "Product name is required").max(200),
  quality_grade: z.string().trim().max(120).nullable().optional(),
  packaging_format: z.string().trim().max(150).nullable().optional(),
  pack_size: z.string().trim().max(80).nullable().optional(),
  unit: z.string().trim().max(50).default("cartons"),
  moq: z.coerce.number().nonnegative().nullable().optional(),
  unit_price: z.coerce.number().nonnegative("Unit price must be >= 0"),
  internal_unit_cost: z.coerce.number().nonnegative().nullable().optional(),
});

export const QuotationLineInputSchema = z.object({
  id: z.string().optional(),
  knowledge_item_id: z.string().uuid().nullable().optional(),
  price_list_item_id: z.string().uuid().nullable().optional(),
  sku_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().min(1, "Product name is required").max(200),
  quality_grade: z.string().trim().max(120).nullable().optional(),
  certifications: z.string().trim().max(300).nullable().optional(),
  packaging_format: z.string().trim().max(150).nullable().optional(),
  pack_size: z.string().trim().max(80).nullable().optional(),
  units_per_case: z.coerce.number().int().positive().nullable().optional(),
  label_language: z.string().trim().max(80).nullable().optional(),
  quantity: z.coerce.number().positive("Quantity must be > 0"),
  unit: z.string().trim().max(50).default("cartons"),
  moq: z.coerce.number().nonnegative().nullable().optional(),
  unit_price: z.coerce.number().nonnegative(),
  discount_pct: z.coerce.number().min(0).max(100).default(0),
  tax_pct: z.coerce.number().min(0).max(100).default(0),
  internal_unit_cost: z.coerce.number().nonnegative().nullable().optional(),
});

export const QuotationChargeInputSchema = z.object({
  id: z.string().optional(),
  charge_type: z.enum(CHARGE_TYPES),
  label: z.string().trim().min(1).max(150),
  handling_status: z.enum(CHARGE_HANDLING_STATUSES).default("awaiting_confirmation"),
  is_required: z.boolean().default(true),
  amount: z.coerce.number().nonnegative().default(0),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const QuotationAlternativeInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(100),
  notes: z.string().trim().max(1000).nullable().optional(),
  is_selected_by_buyer: z.boolean().default(false),
  lines: z.array(QuotationLineInputSchema).min(1, "Each offer option requires at least 1 product line"),
  charges: z.array(QuotationChargeInputSchema).default([]),
});

export const CreateQuotationSchema = z.object({
  deal_id: z.string().uuid("Valid opportunity deal_id is required"),
  contact_id: z.string().uuid().nullable().optional(),
  currency_code: z.string().trim().length(3).default("USD"),
  incoterm: z.string().trim().min(2).max(20).default("FOB"),
  named_place: z.string().trim().max(150).nullable().optional(),
  payment_terms: z.string().trim().max(300).nullable().optional(),
  validity_date: z.string().nullable().optional(),
  confirmed_dispatch_timing: z.string().trim().max(200).nullable().optional(),
  exclusions: z.string().trim().max(1000).nullable().optional(),
});

export const SaveQuotationSchema = z.object({
  currency_code: z.string().trim().length(3).default("USD"),
  incoterm: z.string().trim().min(2).max(20).default("FOB"),
  named_place: z.string().trim().max(150).nullable().optional(),
  payment_terms: z.string().trim().max(300).nullable().optional(),
  validity_date: z.string().nullable().optional(),
  confirmed_dispatch_timing: z.string().trim().max(200).nullable().optional(),
  exclusions: z.string().trim().max(1000).nullable().optional(),
  change_notes: z.string().trim().max(500).nullable().optional(),
  alternatives: z.array(QuotationAlternativeInputSchema).min(1).max(5),
});

export type SaveQuotationInput = z.input<typeof SaveQuotationSchema>;

export const QuotationTransitionSchema = z.object({
  action: z.enum([
    "submit_for_approval",
    "approve",
    "mark_sent",
    "record_acceptance",
    "mark_declined",
    "mark_expired",
  ]),
  accepted_po_ref: z.string().trim().max(120).nullable().optional(),
  acceptance_evidence_notes: z.string().trim().max(2000).nullable().optional(),
  selected_alternative_id: z.string().uuid().nullable().optional(),
  change_notes: z.string().trim().max(500).nullable().optional(),
});
