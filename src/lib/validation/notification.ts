import { z } from "zod";

export const NOTIFICATION_CATEGORIES = [
  "general",
  "task_assignment",
  "task_due",
  "task_overdue",
  "contact_assignment",
  "ai_proposal_ready",
  "ai_proposal_failed",
  "team_invitation",
  "role_change",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const CreateNotificationSchema = z.object({
  recipient_user_id: z.string().uuid("Invalid recipient user ID"),
  title: z.string().min(1, "Title is required").max(200, "Title is too long"),
  message: z.string().min(1, "Message is required").max(1000, "Message is too long"),
  link_url: z.string().max(500).nullable().optional(),
  category: z.enum(NOTIFICATION_CATEGORIES).default("general"),
});

export type CreateNotificationInput = z.infer<typeof CreateNotificationSchema>;

export const UpdateNotificationSchema = z.object({
  is_read: z.boolean(),
});

export type UpdateNotificationInput = z.infer<typeof UpdateNotificationSchema>;
