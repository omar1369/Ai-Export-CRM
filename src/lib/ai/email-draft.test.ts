import { describe, it, expect } from "vitest";
import { EmailDraftV1Schema } from "./schemas";

describe("AI Email Draft Schema & Grounding Safety (EmailDraftV1)", () => {
  const validDraft = {
    schema_version: "1.0.0" as const,
    recipient_name: "Youssef Mansour",
    recipient_email: "youssef@dubaiimporters.ae",
    subject: "Following up on our Gulfood 2026 discussion — Egyptian Olive Oil",
    greeting: "Dear Mr. Mansour,",
    body: "Thank you for meeting with us at Gulfood 2026 to discuss extra virgin olive oil supply.\n\nPlease find our preliminary terms:\n- FOB Price: [Specify Unit Price per Metric Ton]\n- Lead Time: [Specify Lead Time in Weeks]\n- Quotation: [Attach Formal Quotation PDF]",
    closing: "Best regards,\nExport Sales Department",
    referenced_crm_records: {
      contact_id: "123e4567-e89b-12d3-a456-426614174000",
      interaction_id: "123e4567-e89b-12d3-a456-426614174001",
      exhibition_name: "Gulfood 2026",
    },
    anti_hallucination_placeholders: [
      "[Specify Unit Price per Metric Ton]",
      "[Specify Lead Time in Weeks]",
      "[Attach Formal Quotation PDF]",
    ],
  };

  it("validates a complete, fact-grounded EmailDraftV1 payload", () => {
    const parsed = EmailDraftV1Schema.safeParse(validDraft);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.recipient_email).toBe("youssef@dubaiimporters.ae");
      expect(parsed.data.anti_hallucination_placeholders).toHaveLength(3);
    }
  });

  it("rejects payload with invalid recipient email format", () => {
    const invalid = {
      ...validDraft,
      recipient_email: "not-an-email-string",
    };
    const parsed = EmailDraftV1Schema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it("rejects payload missing subject line", () => {
    const invalid = {
      ...validDraft,
      subject: undefined,
    };
    const parsed = EmailDraftV1Schema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it("rejects payload missing body", () => {
    const invalid = {
      ...validDraft,
      body: undefined,
    };
    const parsed = EmailDraftV1Schema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it("enforces schema_version 1.0.0 literal", () => {
    const invalid = {
      ...validDraft,
      schema_version: "2.0.0",
    };
    const parsed = EmailDraftV1Schema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it("handles empty or omitted anti_hallucination_placeholders cleanly", () => {
    const minimal = {
      schema_version: "1.0.0" as const,
      recipient_name: "Tariq",
      recipient_email: "tariq@test.com",
      subject: "Test Subject",
      greeting: "Hello,",
      body: "Test body text.",
      closing: "Regards,",
    };
    const parsed = EmailDraftV1Schema.safeParse(minimal);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.anti_hallucination_placeholders).toEqual([]);
      expect(parsed.data.referenced_crm_records).toEqual({});
    }
  });
});
