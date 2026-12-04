import { z } from "zod";

export const SearchDiscoverySchema = z.object({
  hsCode: z
    .string()
    .trim()
    .regex(/^[0-9]{2,10}$/, "HS code must contain 2 to 10 digits (e.g. 190219 or 0805)"),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use ISO 2-letter country code (e.g. DE, US, SA)")
    .transform((v) => v.toUpperCase())
    .optional()
    .or(z.literal("").transform(() => undefined)),
  productKeyword: z.string().trim().max(120).optional(),
  useSandboxPreview: z.boolean().default(false),
});

export const AddManualDiscoveredBuyerSchema = z.object({
  hsCode: z
    .string()
    .trim()
    .regex(/^[0-9]{2,10}$/, "HS code must contain 2 to 10 digits"),
  companyName: z.string().trim().min(2).max(160),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Use ISO 2-letter country code")
    .transform((v) => v.toUpperCase())
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  city: z.string().trim().max(100).nullable().optional(),
  website: z.string().trim().max(240).nullable().optional(),
  productDescription: z.string().trim().max(300).nullable().optional(),
  contactName: z.string().trim().max(120).nullable().optional(),
  contactEmail: z
    .string()
    .trim()
    .email("Invalid contact email")
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  verificationSource: z.string().trim().min(3).max(120),
});

export const ImportDiscoveredBuyerSchema = z.object({
  resolution: z
    .enum(["auto_check", "skip", "link_existing_company", "create_new"])
    .default("auto_check"),
  targetCompanyId: z.string().uuid().optional(),
});
