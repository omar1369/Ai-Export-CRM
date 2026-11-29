import { z } from "zod";

export const CreateTaskSchema = z.object({
  title: z.string().min(1, "Task title is required").max(200, "Title is too long"),
  description: z.string().max(2000).nullable().optional(),
  contact_id: z.string().uuid("Invalid contact ID").nullable().optional(),
  company_id: z.string().uuid("Invalid company ID").nullable().optional(),
  deal_id: z.string().uuid("Invalid deal ID").nullable().optional(),
  assigned_to: z.string().uuid("Invalid assignee ID").nullable().optional(),
  due_at: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

export const UpdateTaskSchema = z.object({
  title: z.string().min(1, "Task title is required").max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  contact_id: z.string().uuid().nullable().optional(),
  company_id: z.string().uuid().nullable().optional(),
  deal_id: z.string().uuid().nullable().optional(),
  assigned_to: z.string().uuid().optional(),
  due_at: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]).optional(),
});
