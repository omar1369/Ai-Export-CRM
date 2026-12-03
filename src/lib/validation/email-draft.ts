import { z } from "zod";

export const GenerateEmailDraftSchema = z.object({
  contact_id: z.string().uuid("Invalid contact ID"),
  interaction_id: z.string().uuid("Invalid interaction ID").nullable().optional(),
  deal_id: z.string().uuid("Invalid deal ID").nullable().optional(),
  channel: z.enum(["email", "whatsapp"]).default("email"),
  tone: z.enum(["formal", "semi_formal", "friendly_commercial"]).default("formal"),
  custom_instructions: z.string().max(1000).nullable().optional(),
});

export const SaveEmailDraftSchema = z.object({
  subject: z.string().min(1, "Subject line is required").max(300).optional(),
  body: z.string().min(1, "Email body cannot be empty").optional(),
  recipient_email: z.string().email("Invalid recipient email").nullable().optional(),
  recipient_name: z.string().max(100).nullable().optional(),
  recipient_phone: z.string().max(50).nullable().optional(),
  whatsapp_body: z.string().max(4000).nullable().optional(),
  channel: z.enum(["email", "whatsapp"]).optional(),
  status: z.enum(["draft", "ready", "manually_sent", "reply_recorded", "archived"]).optional(),
});

export const MarkEmailSentSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export const RecordEmailReplySchema = z.object({
  reply_notes: z.string().min(1, "Reply summary or notes are required").max(3000),
});

export const RecordWhatsAppActionSchema = z.object({
  action: z.enum(["whatsapp_copied", "whatsapp_opened"]),
  notes: z.string().max(500).optional(),
});
