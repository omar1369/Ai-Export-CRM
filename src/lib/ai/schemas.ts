import { z } from "zod";

/**
 * 1. Business Card Structured Extraction Schema (Version 1.0.0)
 * Adheres strictly to docs/AI_WORKFLOWS.md section 3.1.
 */
export const BusinessCardExtractionV1Schema = z.object({
  schema_version: z.literal("1.0.0").default("1.0.0"),
  full_name: z
    .string()
    .nullable()
    .describe("Full name of the contact. Null if unreadable or absent."),
  job_title: z
    .string()
    .nullable()
    .describe("Job title or executive position. Null if absent."),
  company_name: z
    .string()
    .nullable()
    .describe("Name of the company or organization. Null if absent."),
  email: z
    .string()
    .email()
    .nullable()
    .or(z.null())
    .describe("Valid email address extracted from card. Null if absent or invalid."),
  phone_primary: z
    .string()
    .nullable()
    .describe("Primary telephone or mobile number with international country code."),
  phone_secondary: z
    .string()
    .nullable()
    .describe("Alternative telephone, fax, or WhatsApp number."),
  website: z.string().nullable().describe("Company website URL. Null if absent."),
  address: z
    .object({
      street: z.string().nullable().default(null),
      city: z.string().nullable().default(null),
      state_province: z.string().nullable().default(null),
      postal_code: z.string().nullable().default(null),
      country_code: z
        .string()
        .length(2)
        .nullable()
        .describe(
          "ISO 3166-1 alpha-2 country code ONLY if explicitly stated on card. Never infer."
        )
        .default(null),
    })
    .default({
      street: null,
      city: null,
      state_province: null,
      postal_code: null,
      country_code: null,
    }),
  detected_languages: z
    .array(z.string())
    .default([])
    .describe("Languages detected on the card face."),
  field_confidence: z
    .record(z.string(), z.enum(["high", "medium", "low", "unclear"]))
    .default({})
    .describe("Extraction certainty per field."),
  unextracted_text_snippets: z
    .array(z.string())
    .default([])
    .describe("Text blocks found on card that could not be mapped to known fields."),
});

export type BusinessCardExtractionV1 = z.infer<typeof BusinessCardExtractionV1Schema>;

/**
 * 2. Meeting Note Organization Schema (Version 1.0.0)
 * Adheres strictly to docs/AI_WORKFLOWS.md section 3.2.
 */
export const MeetingOrganizationV1Schema = z.object({
  schema_version: z.literal("1.0.0").default("1.0.0"),
  concise_summary: z
    .string()
    .describe("2-3 sentence executive summary of the meeting."),
  buyer_requirements: z.object({
    product_name: z
      .string()
      .describe("Primary export product discussed (e.g. Spaghetti, Olive Oil)."),
    specifications: z
      .string()
      .nullable()
      .default(null)
      .describe("Quality grade, protein percentage, technical specs."),
    packaging: z
      .string()
      .nullable()
      .default(null)
      .describe("Packaging format (e.g., 500g pillow pack, 25kg bulk sack)."),
    quantity_value: z
      .number()
      .nonnegative("Quantity value cannot be negative")
      .nullable()
      .default(null)
      .describe("Numerical quantity required."),
    quantity_unit: z
      .string()
      .nullable()
      .default(null)
      .describe("Unit of measure (e.g., containers, metric tons, cartons)."),
    frequency: z
      .string()
      .nullable()
      .default(null)
      .describe("Delivery cadence (e.g., monthly, one-time trial, quarterly)."),
    private_label: z
      .boolean()
      .default(false)
      .describe(
        "True if buyer requested OEM/private label; false if own brand; null if not mentioned."
      ),
    target_price_value: z
      .number()
      .nonnegative("Target price cannot be negative")
      .nullable()
      .default(null)
      .describe("Target price stated by buyer. Must remain null if not mentioned."),
    target_price_currency: z
      .string()
      .length(3)
      .nullable()
      .default(null)
      .describe("ISO 4217 currency code (e.g. USD, EUR) only if target price given."),
    commercial_requests: z
      .array(z.string())
      .default([])
      .describe("Specific requests: e.g. formal quotation, product samples, halal certificate."),
    missing_critical_info: z
      .array(z.string())
      .default([])
      .describe("Essential facts missing from conversation (e.g., destination port, payment terms)."),
  }),
  suggested_next_actions: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().describe("Imperative task title (e.g. Send 500g pasta samples)."),
        description: z.string().nullable().default(null),
        suggested_due_date_offset_days: z
          .number()
          .int()
          .default(3)
          .describe("Recommended days from today to execute follow-up."),
        priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
      })
    )
    .default([]),
  evidence_citations: z
    .array(
      z.object({
        claim: z.string(),
        source_snippet: z
          .string()
          .describe("Exact quote from original notes supporting this claim."),
      })
    )
    .default([]),
});

export type MeetingOrganizationV1 = z.infer<typeof MeetingOrganizationV1Schema>;

/**
 * 3. Unified Quick Capture Proposal Schema (combining Card + Meeting Notes)
 */
export const CaptureLeadProposalV1Schema = z.object({
  schema_version: z.literal("1.0.0").default("1.0.0"),
  card: BusinessCardExtractionV1Schema.nullable().default(null),
  meeting: MeetingOrganizationV1Schema.nullable().default(null),
});

export type CaptureLeadProposalV1 = z.infer<typeof CaptureLeadProposalV1Schema>;

/**
 * 4. Human Approval / Rejection Payload Schema
 * Used when the user confirms edits and approves saving to CRM.
 */
export const ApproveProposalInputSchema = z.object({
  contact_mode: z.enum(["create_new", "link_existing"]).default("create_new"),
  existing_contact_id: z.string().uuid().nullable().optional(),
  contact: z.object({
    full_name: z.string().min(1, "Full name is required"),
    job_title: z.string().nullable().optional(),
    email: z.string().email("Invalid email format").nullable().optional().or(z.literal("")),
    phone: z.string().nullable().optional(),
    website: z.string().nullable().optional(),
    country_code: z.string().length(2).nullable().optional(),
    city: z.string().nullable().optional(),
    lead_source: z
      .enum(["exhibition", "referral", "outbound", "website", "direct_meeting", "other"])
      .default("exhibition"),
    exhibition_name: z.string().nullable().optional(),
    exhibition_date: z.string().nullable().optional(),
    exhibition_location: z.string().nullable().optional(),
  }),
  company: z.object({
    name: z.string().min(1, "Company name is required"),
    website: z.string().nullable().optional(),
    country_code: z.string().length(2).nullable().optional(),
    city: z.string().nullable().optional(),
  }),
  interaction: z.object({
    type: z
      .enum(["exhibition_meeting", "direct_meeting", "phone_call", "email", "whatsapp", "other"])
      .default("exhibition_meeting"),
    original_notes: z.string().min(1, "Original meeting notes are required"),
    ai_summary: z.string().nullable().optional(),
  }),
  buyer_requirements: z
    .object({
      product_name: z.string().min(1, "Product name is required"),
      specifications: z.string().nullable().optional(),
      packaging: z.string().nullable().optional(),
      quantity_value: z.number().nullable().optional(),
      quantity_unit: z.string().nullable().optional(),
      frequency: z.string().nullable().optional(),
      private_label: z.boolean().default(false),
      target_price_value: z.number().nullable().optional(),
      target_price_currency: z.string().length(3).nullable().optional(),
      commercial_request: z.string().nullable().optional(),
      missing_information: z.string().nullable().optional(),
    })
    .optional(),
  approved_tasks: z
    .array(
      z.object({
        title: z.string().min(1, "Task title is required"),
        description: z.string().nullable().optional(),
        due_at: z.string().datetime().nullable().optional(),
        priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
      })
    )
    .default([]),
});

export type ApproveProposalInput = z.infer<typeof ApproveProposalInputSchema>;

/**
 * 5. Email Draft Structured Output Schema (Version 1.0.0)
 * Adheres strictly to docs/AI_WORKFLOWS.md section 3.3.
 */
export const EmailDraftV1Schema = z.object({
  schema_version: z.literal("1.0.0").default("1.0.0"),
  recipient_name: z.string().describe("Recipient's full name or title."),
  recipient_email: z.string().email().describe("Recipient's email address."),
  subject: z.string().describe("Clear, commercial subject line referencing meeting context."),
  greeting: z.string().describe("Formal greeting appropriate for target culture."),
  body: z.string().describe("Complete draft body text formatted with standard line breaks."),
  closing: z.string().describe("Professional closing with sender placeholder."),
  whatsapp_message: z
    .string()
    .nullable()
    .optional()
    .describe("Concise mobile WhatsApp follow-up version grounded in the exact same approved facts."),
  referenced_crm_records: z
    .object({
      contact_id: z.string().uuid().nullable().optional(),
      interaction_id: z.string().uuid().nullable().optional(),
      exhibition_name: z.string().nullable().optional(),
    })
    .default({}),
  anti_hallucination_placeholders: z
    .array(z.string())
    .default([])
    .describe(
      "List of placeholders requiring employee input before sending (e.g., [Specify Lead Time], [Attach Quotation PDF])."
    ),
});

export type EmailDraftV1 = z.infer<typeof EmailDraftV1Schema>;

