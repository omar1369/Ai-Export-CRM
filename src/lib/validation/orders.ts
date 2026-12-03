import { z } from "zod";

export const ORDER_STATUSES = [
  "draft_order",
  "confirmed",
  "in_production",
  "partially_shipped",
  "fully_shipped",
  "closed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft_order: "Draft Order",
  confirmed: "Confirmed",
  in_production: "In Production",
  partially_shipped: "Partially Shipped",
  fully_shipped: "Fully Shipped",
  closed: "Closed",
  cancelled: "Cancelled",
};

export const SHIPMENT_SUMMARY_STATUSES = [
  "not_started",
  "partially_shipped",
  "fully_shipped",
] as const;

export type ShipmentSummaryStatus = (typeof SHIPMENT_SUMMARY_STATUSES)[number];

export const SHIPMENT_SUMMARY_LABELS: Record<ShipmentSummaryStatus, string> = {
  not_started: "Not Shipped",
  partially_shipped: "Partially Shipped",
  fully_shipped: "Fully Shipped",
};

export const PAYMENT_SUMMARY_STATUSES = [
  "pending",
  "partial",
  "paid",
  "overdue",
] as const;

export type PaymentSummaryStatus = (typeof PAYMENT_SUMMARY_STATUSES)[number];

export const TRANSPORT_MODES = [
  "sea",
  "air",
  "land",
  "courier",
  "multimodal",
] as const;

export type TransportMode = (typeof TRANSPORT_MODES)[number];

export const SHIPMENT_STATUSES = [
  "planned",
  "in_transit",
  "customs_clearance",
  "delayed",
  "delivered",
  "cancelled",
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  planned: "Planned",
  in_transit: "In Transit",
  customs_clearance: "Customs Clearance",
  delayed: "Delayed",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const MILESTONE_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "delayed",
  "na",
] as const;

export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  delayed: "Delayed",
  na: "N/A",
};

export const UPDATE_SOURCES = ["manual", "imported", "external_api"] as const;
export type UpdateSource = (typeof UPDATE_SOURCES)[number];

export const UPDATE_SOURCE_LABELS: Record<UpdateSource, string> = {
  manual: "Manual",
  imported: "Imported",
  external_api: "Verified Carrier API",
};

export const CreateOrderFromQuotationSchema = z.object({
  quotation_id: z.string().uuid("Valid quotation_id is required"),
  alternative_id: z.string().uuid().nullable().optional(),
  customer_po_ref: z.string().trim().max(120).nullable().optional(),
  confirmed_production_date: z.string().nullable().optional(),
  confirmed_dispatch_date: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const OrderLineInputSchema = z.object({
  sku_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().min(1, "Product name is required").max(200),
  packaging_format: z.string().trim().max(150).nullable().optional(),
  pack_size: z.string().trim().max(80).nullable().optional(),
  unit: z.string().trim().max(50).default("cartons"),
  ordered_qty: z.coerce.number().positive("Ordered quantity must be > 0"),
  unit_price: z.coerce.number().nonnegative().default(0),
  discount_pct: z.coerce.number().min(0).max(100).default(0),
  tax_pct: z.coerce.number().min(0).max(100).default(0),
  artwork_id: z.string().uuid().nullable().optional(),
});

export const CreateManualOrderSchema = z.object({
  deal_id: z.string().uuid("Valid opportunity deal_id is required"),
  contact_id: z.string().uuid().nullable().optional(),
  customer_po_ref: z.string().trim().max(120).nullable().optional(),
  currency_code: z.string().trim().length(3).default("USD"),
  incoterm: z.string().trim().min(2).max(20).default("FOB"),
  named_place: z.string().trim().max(150).nullable().optional(),
  payment_terms: z.string().trim().max(300).nullable().optional(),
  confirmed_production_date: z.string().nullable().optional(),
  confirmed_dispatch_date: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  lines: z.array(OrderLineInputSchema).min(1, "Order requires at least 1 SKU line"),
});

export const UpdateOrderSchema = z.object({
  order_status: z.enum(ORDER_STATUSES).optional(),
  payment_summary_status: z.enum(PAYMENT_SUMMARY_STATUSES).optional(),
  customer_po_ref: z.string().trim().max(120).nullable().optional(),
  confirmed_production_date: z.string().nullable().optional(),
  confirmed_dispatch_date: z.string().nullable().optional(),
  next_action: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const CreateShipmentTemplateSchema = z.object({
  name: z.string().trim().min(2, "Template name is required").max(120),
  transport_mode: z.enum(TRANSPORT_MODES).default("sea"),
  is_default: z.boolean().default(false),
  steps: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(60),
        label: z.string().trim().min(1).max(120),
        responsible_party: z.string().trim().max(120).nullable().optional(),
      })
    )
    .min(1, "Template requires at least 1 milestone step"),
});

export const CreateShipmentSchema = z.object({
  order_id: z.string().uuid("Valid order_id is required"),
  template_id: z.string().uuid().nullable().optional(),
  transport_mode: z.enum(TRANSPORT_MODES).default("sea"),
  carrier_name: z.string().trim().max(150).nullable().optional(),
  booking_or_bl_number: z.string().trim().max(150).nullable().optional(),
  container_number: z.string().trim().max(100).nullable().optional(),
  origin_port: z.string().trim().max(150).nullable().optional(),
  destination_port: z.string().trim().max(150).nullable().optional(),
  original_planned_etd: z.string().nullable().optional(),
  original_planned_eta: z.string().nullable().optional(),
  responsible_party: z.string().trim().max(150).nullable().optional(),
  next_action: z.string().trim().max(500).nullable().optional(),
  update_source: z.enum(UPDATE_SOURCES).default("manual"),
  notes: z.string().trim().max(2000).nullable().optional(),
  allocations: z
    .array(
      z.object({
        order_line_item_id: z.string().uuid(),
        allocated_qty: z.coerce.number().positive(),
      })
    )
    .min(1, "Select at least 1 order line quantity for this shipment"),
});

export const UpdateMilestoneSchema = z.object({
  status: z.enum(MILESTONE_STATUSES).optional(),
  original_planned_date: z.string().nullable().optional(),
  latest_estimated_date: z.string().nullable().optional(),
  actual_date: z.string().nullable().optional(),
  delay_reason: z.string().trim().max(500).nullable().optional(),
  responsible_party: z.string().trim().max(150).nullable().optional(),
  next_action: z.string().trim().max(500).nullable().optional(),
  update_source: z.enum(UPDATE_SOURCES).default("manual"),
  note: z.string().trim().max(500).nullable().optional(),
});
