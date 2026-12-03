import { z } from "zod";

export const CRM_IMPORT_FIELDS = [
  "full_name",
  "company_name",
  "job_title",
  "email",
  "phone",
  "country_code",
  "city",
  "website",
  "lead_source",
  "notes",
] as const;

export type CrmImportField = (typeof CRM_IMPORT_FIELDS)[number];

export const CRM_IMPORT_FIELD_LABELS: Record<CrmImportField, { label: string; required?: boolean }> = {
  full_name: { label: "Contact Full Name", required: true },
  company_name: { label: "Company / Buyer Name" },
  job_title: { label: "Job Title / Role" },
  email: { label: "Work Email" },
  phone: { label: "Phone / WhatsApp" },
  country_code: { label: "Country Code (ISO 2-letter, e.g. DE, AE)" },
  city: { label: "City" },
  website: { label: "Company Website" },
  lead_source: { label: "Lead Source (exhibition, referral, outbound, website, direct_meeting, other)" },
  notes: { label: "Notes" },
};

export const RESOLUTION_ACTIONS = [
  "create_new",
  "link_existing_company",
  "create_separate",
  "skip",
] as const;

export type ImportResolutionAction = (typeof RESOLUTION_ACTIONS)[number];

export const StageImportBatchSchema = z.object({
  file_name: z.string().trim().min(1, "File name is required").max(255),
  column_mapping: z.record(z.string(), z.string().nullable()).default({}),
  rows: z
    .array(z.record(z.string(), z.string()))
    .min(1, "CSV contains no data rows")
    .max(1000, "Maximum 1,000 rows per CSV import batch"),
});

export type StageImportBatchInput = z.input<typeof StageImportBatchSchema>;

export const CommitImportBatchSchema = z.object({
  resolutions: z.record(z.string(), z.enum(RESOLUTION_ACTIONS)).default({}),
});

export type CommitImportBatchInput = z.infer<typeof CommitImportBatchSchema>;
