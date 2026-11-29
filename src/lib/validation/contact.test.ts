import { describe, it, expect } from "vitest";
import { contactFormSchema } from "./contact";

describe("contactFormSchema", () => {
  const validData = {
    full_name: "Tariq Mansour",
    email: "tariq@exportco.com",
    company_name: "Nile Agri Exports",
    country: "Egypt",
    team_size: "4-10" as const,
    interested_plan: "professional" as const,
    message: "We need offline exhibition lead capture for Gulfood 2026.",
    honeypot: "",
  };

  it("validates correct contact submission data", () => {
    const result = contactFormSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.full_name).toBe("Tariq Mansour");
      expect(result.data.interested_plan).toBe("professional");
    }
  });

  it("defaults interested_plan to general_inquiry when omitted", () => {
    const { interested_plan, ...rest } = validData;
    void interested_plan;
    const result = contactFormSchema.safeParse(rest);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.interested_plan).toBe("general_inquiry");
    }
  });

  it("fails if full_name is too short (< 2 chars)", () => {
    const result = contactFormSchema.safeParse({ ...validData, full_name: "A" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("at least 2 characters");
    }
  });

  it("fails if email is invalid", () => {
    const result = contactFormSchema.safeParse({ ...validData, email: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("valid work email");
    }
  });

  it("fails if company_name is missing or empty", () => {
    const result = contactFormSchema.safeParse({ ...validData, company_name: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("at least 2 characters");
    }
  });

  it("fails if country is missing or empty", () => {
    const result = contactFormSchema.safeParse({ ...validData, country: "" });
    expect(result.success).toBe(false);
  });

  it("fails if team_size is invalid enum", () => {
    const result = contactFormSchema.safeParse({ ...validData, team_size: "100-200" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("export team size");
    }
  });

  it("fails if message is less than 10 characters", () => {
    const result = contactFormSchema.safeParse({ ...validData, message: "Too short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("at least 10 characters");
    }
  });

  it("rejects bot submission when honeypot field is filled", () => {
    const result = contactFormSchema.safeParse({ ...validData, honeypot: "spam bot text" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain("Spam submission rejected");
    }
  });
});
