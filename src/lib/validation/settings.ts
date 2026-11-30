import { z } from "zod";

export const ProfilePreferencesSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("system"),
  date_format: z.enum(["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"]).default("YYYY-MM-DD"),
  email_notifications: z.boolean().default(true),
  in_app_notifications: z.boolean().default(true),
});

export type ProfilePreferences = z.infer<typeof ProfilePreferencesSchema>;

export const UpdateProfilePreferencesSchema = z.object({
  full_name: z.string().min(1, "Name is required").max(100, "Name is too long"),
  timezone: z.string().min(1, "Timezone is required").max(50),
  locale: z.enum(["en", "ar"]).default("en"),
  avatar_path: z.string().nullable().optional(),
  preferences: ProfilePreferencesSchema.optional(),
});

export type UpdateProfilePreferencesInput = z.infer<typeof UpdateProfilePreferencesSchema>;

export const UpdateOrganizationSettingsSchema = z.object({
  name: z.string().min(1, "Organization name is required").max(100).optional(),
  default_currency: z.string().length(3, "Currency code must be 3 characters").default("USD"),
  default_timezone: z.string().min(1, "Default timezone is required").max(50).default("UTC"),
  business_type: z.string().max(100).nullable().optional(),
});

export type UpdateOrganizationSettingsInput = z.infer<typeof UpdateOrganizationSettingsSchema>;
