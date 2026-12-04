import { z } from "zod";

export const CONSENT_STATUSES = ["opted_in", "pending", "opted_out"] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const CONSENT_SOURCES = [
  "exhibition_card",
  "website_form",
  "existing_customer_relationship",
  "manual_opt_in",
  "double_opt_in",
  "imported_verified",
  "buyer_unsubscribed",
] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];

export const CONSENT_SOURCE_LABELS: Record<ConsentSource, string> = {
  exhibition_card: "Exhibition Business Card / Meeting Opt-In",
  website_form: "Website Inquiry Opt-In",
  existing_customer_relationship: "Existing Commercial Relationship",
  manual_opt_in: "Manual Sales Confirmation",
  double_opt_in: "Verified Double Opt-In",
  imported_verified: "Verified Opt-In Import",
  buyer_unsubscribed: "Buyer Unsubscribed",
};

export const CAMPAIGN_STATUSES = [
  "draft",
  "active",
  "paused",
  "completed",
  "archived",
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const UpsertConsentSchema = z.object({
  contactId: z.string().uuid(),
  status: z.enum(CONSENT_STATUSES),
  consentSource: z.enum(CONSENT_SOURCES).default("manual_opt_in"),
  evidenceNotes: z.string().max(1000).nullable().optional(),
  revokedReason: z.string().max(500).nullable().optional(),
});

export const CreateCampaignSchema = z.object({
  name: z.string().trim().min(2).max(120),
  objective: z.string().trim().max(500).nullable().optional(),
  targetCountryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use ISO 2-letter country code")
    .transform((v) => v.toUpperCase())
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  targetHsCode: z.string().trim().max(24).nullable().optional(),
});

export const UpdateCampaignStatusSchema = z.object({
  status: z.enum(CAMPAIGN_STATUSES),
});

export const AddCampaignStepSchema = z.object({
  stepOrder: z.number().int().min(1).max(10),
  delayDays: z.number().int().min(0).max(365).default(0),
  channel: z.enum(["email", "whatsapp_draft"]).default("email"),
  subjectTemplate: z.string().trim().min(1).max(240),
  bodyTemplate: z.string().trim().min(1).max(5000),
  knowledgeItemId: z.string().uuid().nullable().optional(),
});

export const EnrollContactsSchema = z.object({
  contactIds: z.array(z.string().uuid()).min(1).max(100),
});

export const PrepareStepDraftSchema = z.object({
  enrollmentId: z.string().uuid(),
  stepOrder: z.number().int().min(1).max(10),
});

export const PublicUnsubscribeSchema = z.object({
  reason: z.string().trim().max(400).optional(),
});
