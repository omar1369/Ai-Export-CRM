import { z } from "zod";

export const EMAIL_PROVIDERS = ["gmail", "outlook"] as const;
export type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

export const EMAIL_PROVIDER_LABELS: Record<EmailProvider, string> = {
  gmail: "Google Workspace / Gmail (Primary Pilot)",
  outlook: "Microsoft 365 / Outlook",
};

export const SOURCE_OF_TRUTH_ENTITIES = [
  "contacts",
  "price_lists",
  "orders",
  "shipments",
  "payments",
] as const;

export type SourceOfTruthEntity = (typeof SOURCE_OF_TRUTH_ENTITIES)[number];

export const SOURCE_ENTITY_LABELS: Record<SourceOfTruthEntity, string> = {
  contacts: "Contacts & Buyer Accounts",
  price_lists: "Product SKUs & Price Lists",
  orders: "Export Orders & Fulfillment",
  shipments: "Shipment Tracking & Milestones",
  payments: "Payment Visibility Schedules",
};

export const SOURCE_MODES = [
  "crm_native",
  "csv_import",
  "erp_webhook",
  "carrier_api",
] as const;

export type SourceMode = (typeof SOURCE_MODES)[number];

export const SOURCE_MODE_LABELS: Record<SourceMode, string> = {
  crm_native: "Dex AI Native (Manual & UI)",
  csv_import: "Validated CSV Template Import",
  erp_webhook: "ERP / Backoffice Sync",
  carrier_api: "Verified Carrier API",
};

export const UpdateSourceMappingSchema = z.object({
  entity_type: z.enum(SOURCE_OF_TRUTH_ENTITIES),
  source_mode: z.enum(SOURCE_MODES),
  provider_label: z.string().trim().max(120).nullable().optional(),
  field_mapping: z.record(z.string(), z.string()).default({}),
});

export const UpdateActiveEmailProviderSchema = z.object({
  provider: z.enum(EMAIL_PROVIDERS),
});

export const SendDraftViaInboxSchema = z.object({
  draft_id: z.string().uuid("Valid draft_id is required"),
});
