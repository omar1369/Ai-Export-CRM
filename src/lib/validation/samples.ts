import { z } from "zod";

export const SAMPLE_STATUSES = [
  "requested",
  "preparing",
  "dispatched",
  "received",
  "feedback_pending",
  "completed",
  "cancelled",
] as const;

export type SampleStatus = (typeof SAMPLE_STATUSES)[number];

export const SAMPLE_STATUS_LABELS: Record<SampleStatus, string> = {
  requested: "Requested",
  preparing: "Preparing",
  dispatched: "Dispatched",
  received: "Received",
  feedback_pending: "Feedback Pending",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const COURIER_PROVIDERS = ["dhl", "fedex", "aramex", "ups", "manual", "other"] as const;
export type CourierProvider = (typeof COURIER_PROVIDERS)[number];

export const COURIER_PROVIDER_LABELS: Record<CourierProvider, string> = {
  dhl: "DHL Express",
  fedex: "FedEx",
  aramex: "Aramex",
  ups: "UPS",
  manual: "Hand Carry / Manual Courier",
  other: "Other Carrier",
};

export const SAMPLE_FEEDBACK_RATINGS = ["approved", "minor_changes", "rejected", "pending"] as const;
export type SampleFeedbackRating = (typeof SAMPLE_FEEDBACK_RATINGS)[number];

export const SampleItemInputSchema = z.object({
  buyer_brief_item_id: z.string().uuid().nullable().optional(),
  sku_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().min(1, "Product name is required").max(200),
  pack_size: z.string().trim().max(80).nullable().optional(),
  quantity: z.coerce.number().positive("Quantity must be greater than 0").default(1),
  unit: z.string().trim().max(50).default("packs"),
  batch_lot_number: z.string().trim().max(100).nullable().optional(),
});

export type SampleItemInput = z.input<typeof SampleItemInputSchema>;

export const CreateSampleRequestSchema = z.object({
  deal_id: z.string().uuid("Valid opportunity deal_id is required"),
  contact_id: z.string().uuid().nullable().optional(),
  recipient_name: z.string().trim().min(1, "Recipient name is required").max(150),
  recipient_company: z.string().trim().max(200).nullable().optional(),
  recipient_address: z.string().trim().min(3, "Delivery address is required").max(500),
  recipient_phone: z.string().trim().max(60).nullable().optional(),
  recipient_email: z.string().trim().email().nullable().optional().or(z.literal("")),
  requested_dispatch_date: z.string().nullable().optional(),
  courier_provider: z.enum(COURIER_PROVIDERS).default("dhl"),
  tracking_number: z.string().trim().max(120).nullable().optional(),
  tracking_url: z.string().trim().max(500).nullable().optional(),
  next_action: z.string().trim().max(300).nullable().optional(),
  next_action_due_at: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  items: z.array(SampleItemInputSchema).min(1, "At least one sample item is required").max(50),
});

export type CreateSampleRequestInput = z.input<typeof CreateSampleRequestSchema>;

export const UpdateSampleRequestSchema = z.object({
  status: z.enum(SAMPLE_STATUSES).optional(),
  recipient_name: z.string().trim().min(1).max(150).optional(),
  recipient_company: z.string().trim().max(200).nullable().optional(),
  recipient_address: z.string().trim().min(3).max(500).optional(),
  recipient_phone: z.string().trim().max(60).nullable().optional(),
  recipient_email: z.string().trim().email().nullable().optional().or(z.literal("")),
  requested_dispatch_date: z.string().nullable().optional(),
  actual_dispatch_date: z.string().nullable().optional(),
  received_date: z.string().nullable().optional(),
  courier_provider: z.enum(COURIER_PROVIDERS).optional(),
  tracking_number: z.string().trim().max(120).nullable().optional(),
  tracking_url: z.string().trim().max(500).nullable().optional(),
  next_action: z.string().trim().max(300).nullable().optional(),
  next_action_due_at: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export type UpdateSampleRequestInput = z.input<typeof UpdateSampleRequestSchema>;

export const RecordSampleFeedbackSchema = z.object({
  sample_request_item_id: z.string().uuid().nullable().optional(),
  rating: z.enum(SAMPLE_FEEDBACK_RATINGS).default("pending"),
  score: z.coerce.number().int().min(1).max(5).nullable().optional(),
  feedback_notes: z.string().trim().min(1, "Feedback notes are required").max(2000),
  requested_changes: z.string().trim().max(1000).nullable().optional(),
  next_status: z.enum(SAMPLE_STATUSES).optional(),
});

export type RecordSampleFeedbackInput = z.input<typeof RecordSampleFeedbackSchema>;
