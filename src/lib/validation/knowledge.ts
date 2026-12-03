import { z } from "zod";

export const KNOWLEDGE_CATEGORIES = [
  "product_spec",
  "buyer_material",
  "internal_guidance",
  "certificate",
  "comm_template",
  "planned_launch",
] as const;

export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

export const KNOWLEDGE_VISIBILITIES = ["buyer_safe", "internal_only"] as const;
export type KnowledgeVisibility = (typeof KNOWLEDGE_VISIBILITIES)[number];

export const KNOWLEDGE_APPROVAL_STATUSES = ["draft", "approved", "retired"] as const;
export type KnowledgeApprovalStatus = (typeof KNOWLEDGE_APPROVAL_STATUSES)[number];

export const KNOWLEDGE_CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  product_spec: "Product Specs",
  buyer_material: "Buyer Materials",
  certificate: "Certificates",
  comm_template: "Email / WhatsApp Templates",
  planned_launch: "Planned Launches",
  internal_guidance: "Internal Guidance",
};

export const CreateKnowledgeItemSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(200),
  category: z.enum(KNOWLEDGE_CATEGORIES),
  visibility: z.enum(KNOWLEDGE_VISIBILITIES).default("buyer_safe"),
  sku_code: z.string().trim().max(80).nullable().optional(),
  content: z.string().trim().min(1, "Content is required").max(15000),
  review_due_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  change_notes: z.string().trim().max(500).nullable().optional(),
  publish_immediately: z.boolean().optional().default(false),
});

export type CreateKnowledgeItemInput = z.infer<typeof CreateKnowledgeItemSchema>;

export const UpdateKnowledgeItemSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(200).optional(),
  category: z.enum(KNOWLEDGE_CATEGORIES).optional(),
  visibility: z.enum(KNOWLEDGE_VISIBILITIES).optional(),
  sku_code: z.string().trim().max(80).nullable().optional(),
  content: z.string().trim().min(1, "Content is required").max(15000).optional(),
  review_due_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  change_notes: z.string().trim().max(500).nullable().optional(),
});

export type UpdateKnowledgeItemInput = z.infer<typeof UpdateKnowledgeItemSchema>;

export const KnowledgeStatusActionSchema = z.object({
  action: z.enum(["approve", "retire", "reopen_draft"]),
});

export type KnowledgeStatusActionInput = z.infer<typeof KnowledgeStatusActionSchema>;
