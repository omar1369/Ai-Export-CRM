import { z } from "zod";

export const DEAL_STAGES = [
  "new_contact",
  "qualified",
  "quotation_requested",
  "quotation_sent",
  "negotiation",
  "won",
  "lost",
] as const;

export type DealStage = (typeof DEAL_STAGES)[number];

export const STAGE_LABELS: Record<DealStage, string> = {
  new_contact: "New Contact",
  qualified: "Qualified",
  quotation_requested: "Quotation Requested",
  quotation_sent: "Quotation Sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const CreateDealSchema = z.object({
  name: z.string().min(1, "Deal name is required").max(200, "Name is too long"),
  stage: z.enum(DEAL_STAGES).default("new_contact"),
  external_company_id: z
    .string({ message: "Please select a buyer company before saving the deal" })
    .uuid("Please select a valid buyer company"),
  contact_ids: z
    .array(z.string().uuid("Invalid contact ID"))
    .min(1, "Please link at least one buyer contact before saving the deal"),
  owner_user_id: z.string().uuid("Invalid owner ID").optional(),
  expected_value: z.number().positive("Value must be positive").nullable().optional(),
  currency_code: z.string().length(3, "Currency code must be 3 letters (e.g. USD)").default("USD"),
  expected_close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format must be YYYY-MM-DD").nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
});

export const UpdateDealSchema = z.object({
  name: z.string().min(1, "Deal name is required").max(200).optional(),
  external_company_id: z.string().uuid().nullable().optional(),
  contact_ids: z.array(z.string().uuid()).optional(),
  owner_user_id: z.string().uuid().optional(),
  expected_value: z.number().positive().nullable().optional(),
  currency_code: z.string().length(3).optional(),
  expected_close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  lost_reason: z.string().max(1000).nullable().optional(),
});

export const ChangeDealStageSchema = z.object({
  new_stage: z.enum(DEAL_STAGES, {
    message: "Must be one of the seven approved deal stages",
  }),
  reason: z.string().max(1000).nullable().optional(),
  lost_reason: z.string().max(1000).nullable().optional(),
});
