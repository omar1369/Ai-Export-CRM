import { z } from "zod";

export const contactFormSchema = z.object({
  full_name: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must not exceed 100 characters"),
  email: z
    .string()
    .email("Please enter a valid work email address")
    .max(150, "Email address must not exceed 150 characters"),
  company_name: z
    .string()
    .min(2, "Company name must be at least 2 characters")
    .max(120, "Company name must not exceed 120 characters"),
  country: z
    .string()
    .min(2, "Please select or enter your company country")
    .max(60, "Country must not exceed 60 characters"),
  team_size: z.enum(["1-3", "4-10", "11-25", "25+"], {
    message: "Please select your export team size",
  }),
  interested_plan: z
    .enum(["starter", "professional", "enterprise", "general_inquiry"])
    .default("general_inquiry"),
  message: z
    .string()
    .min(10, "Message must be at least 10 characters")
    .max(2000, "Message must not exceed 2000 characters"),
  honeypot: z.string().max(0, "Spam submission rejected"), // Must be empty
});

export type ContactFormData = z.infer<typeof contactFormSchema>;
