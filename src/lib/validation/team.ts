import { z } from "zod";

export const InviteMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  role: z.enum(["admin", "manager", "employee"], {
    message: "Role must be 'admin', 'manager', or 'employee'",
  }),
});

export type InviteMemberInput = z.infer<typeof InviteMemberSchema>;

export const UpdateMemberRoleSchema = z.object({
  role: z.enum(["admin", "manager", "employee"], {
    message: "Role must be 'admin', 'manager', or 'employee'",
  }),
});

export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleSchema>;

export const UpdateMemberStatusSchema = z.object({
  status: z.enum(["active", "suspended"], {
    message: "Status must be 'active' or 'suspended'",
  }),
});

export type UpdateMemberStatusInput = z.infer<typeof UpdateMemberStatusSchema>;
