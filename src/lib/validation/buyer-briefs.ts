import { z } from "zod";

export const BUYING_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type BuyingPriority = (typeof BUYING_PRIORITIES)[number];

export const BuyerBriefItemInputSchema = z.object({
  knowledge_item_id: z.string().uuid().nullable().optional(),
  sku_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().min(1, "Product name is required").max(200),
  quality_grade: z.string().trim().max(120).nullable().optional(),
  specifications: z.string().trim().max(1000).nullable().optional(),
  packaging_format: z.string().trim().max(150).nullable().optional(),
  pack_size: z.string().trim().max(80).nullable().optional(),
  units_per_case: z.coerce.number().int().positive().nullable().optional(),
  label_language: z.string().trim().max(80).nullable().optional(),
  initial_order_qty: z.coerce.number().nonnegative().nullable().optional(),
  initial_qty_unit: z.string().trim().max(50).nullable().optional(),
  annual_volume_qty: z.coerce.number().nonnegative().nullable().optional(),
  annual_volume_unit: z.string().trim().max(50).nullable().optional(),
  forecast_notes: z.string().trim().max(500).nullable().optional(),
  target_price_value: z.coerce.number().nonnegative().nullable().optional(),
  target_price_currency: z
    .string()
    .trim()
    .length(3)
    .nullable()
    .optional()
    .or(z.literal("")),
  line_notes: z.string().trim().max(500).nullable().optional(),
});

export type BuyerBriefItemInput = z.input<typeof BuyerBriefItemInputSchema>;

export const UpsertBuyerBriefSchema = z.object({
  title: z.string().trim().min(2).max(200).default("Export Buyer Brief"),
  contact_id: z.string().uuid().nullable().optional(),
  destination_country: z
    .string()
    .trim()
    .length(2)
    .nullable()
    .optional()
    .or(z.literal("")),
  destination_port: z.string().trim().max(150).nullable().optional(),
  requested_incoterm: z.string().trim().max(20).nullable().optional(),
  requested_shipping_timing: z.string().trim().max(200).nullable().optional(),
  current_supplier: z.string().trim().max(200).nullable().optional(),
  reason_for_switch: z.string().trim().max(500).nullable().optional(),
  buying_priority: z.enum(BUYING_PRIORITIES).default("medium"),
  missing_info: z.array(z.string().trim().min(1).max(200)).default([]),
  general_notes: z.string().trim().max(3000).nullable().optional(),
  next_action: z.string().trim().max(300).nullable().optional(),
  next_action_due_at: z.string().nullable().optional(),
  items: z.array(BuyerBriefItemInputSchema).max(100).default([]),
});

export type UpsertBuyerBriefInput = z.input<typeof UpsertBuyerBriefSchema>;
