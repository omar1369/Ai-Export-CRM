import { z } from "zod";

export const VALID_MEMBER_ROLES = ["admin", "manager", "employee", "finance", "logistics"] as const;

export const InviteMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  role: z.enum(VALID_MEMBER_ROLES, {
    message: "Role must be 'admin', 'manager', 'employee', or 'finance'",
  }),
});

export type InviteMemberInput = z.infer<typeof InviteMemberSchema>;

export const UpdateMemberRoleSchema = z.object({
  role: z.enum(VALID_MEMBER_ROLES, {
    message: "Role must be 'admin', 'manager', 'employee', or 'finance'",
  }),
});

export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleSchema>;

export const UpdateMemberPermissionsSchema = z.object({
  can_confirm_payments: z.boolean(),
  can_view_internal_costs: z.boolean(),
  can_approve_quotations: z.boolean(),
  max_discount_pct: z.number().min(0, "Minimum discount cap is 0%").max(100, "Maximum discount cap is 100%"),
});

export type UpdateMemberPermissionsInput = z.infer<typeof UpdateMemberPermissionsSchema>;

export const UpdateMemberStatusSchema = z.object({
  status: z.enum(["active", "suspended"], {
    message: "Status must be 'active' or 'suspended'",
  }),
});

export type UpdateMemberStatusInput = z.infer<typeof UpdateMemberStatusSchema>;
