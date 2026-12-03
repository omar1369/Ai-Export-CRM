import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  DEFAULT_PRICING_CONTENT,
  DEFAULT_PRIVACY_CONTENT,
  DEFAULT_TERMS_CONTENT,
  isPlatformAdminEmail,
  updatePlatformSiteContent,
} from "./platform-content";
import { PricingContentSchema, LegalContentSchema } from "@/lib/validation/platform-content";
import { ForbiddenError } from "@/lib/auth/authorization";
import { getTimezoneDayBounds } from "@/lib/utils/timezone";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: vi.fn(() => ({
      upsert: vi.fn(() => Promise.resolve({ error: null })),
    })),
  })),
}));

describe("Track A: Platform Owner CMS & Timezone Bounds", () => {
  const originalEnv = process.env.PLATFORM_ADMIN_EMAILS;

  beforeEach(() => {
    process.env.PLATFORM_ADMIN_EMAILS = "owner@dexai.app, admin@dexai.app";
  });

  afterEach(() => {
    process.env.PLATFORM_ADMIN_EMAILS = originalEnv;
  });

  it("allows only allowlisted platform owner emails to manage public marketing content", () => {
    expect(isPlatformAdminEmail("owner@dexai.app")).toBe(true);
    expect(isPlatformAdminEmail("OWNER@DEXAI.APP")).toBe(true);
    expect(isPlatformAdminEmail("admin@dexai.app")).toBe(true);
    expect(isPlatformAdminEmail("tenant-admin@regina.com")).toBe(false);
    expect(isPlatformAdminEmail("")).toBe(false);
    expect(isPlatformAdminEmail(null)).toBe(false);
  });

  it("denies non-platform-admin tenant users from updating pricing or legal pages", async () => {
    await expect(
      updatePlatformSiteContent("tenant-admin@othercompany.com", "pricing", DEFAULT_PRICING_CONTENT)
    ).rejects.toThrow(ForbiddenError);

    await expect(
      updatePlatformSiteContent("tenant-admin@othercompany.com", "privacy", DEFAULT_PRIVACY_CONTENT)
    ).rejects.toThrow(ForbiddenError);
  });

  it("permits allowlisted platform owner admin to publish validated pricing and legal updates", async () => {
    const res = await updatePlatformSiteContent("owner@dexai.app", "pricing", DEFAULT_PRICING_CONTENT);
    expect(res).toEqual(DEFAULT_PRICING_CONTENT);
  });

  it("verifies default pricing and legal templates pass strict Zod validation", () => {
    expect(PricingContentSchema.safeParse(DEFAULT_PRICING_CONTENT).success).toBe(true);
    expect(LegalContentSchema.safeParse(DEFAULT_PRIVACY_CONTENT).success).toBe(true);
    expect(LegalContentSchema.safeParse(DEFAULT_TERMS_CONTENT).success).toBe(true);
  });

  it("computes accurate 24-hour day bounds shifted for international export timezones", () => {
    // 2026-12-03 12:00:00Z
    const ref = new Date("2026-12-03T12:00:00.000Z");
    const utcBounds = getTimezoneDayBounds("UTC", ref);
    expect(utcBounds.startIso).toBe("2026-12-03T00:00:00.000Z");
    expect(utcBounds.endIso).toBe("2026-12-03T23:59:59.999Z");

    // Asia/Dubai is UTC+4 -> Dec 3 00:00 Dubai = Dec 2 20:00 UTC
    const dubaiBounds = getTimezoneDayBounds("Asia/Dubai", ref);
    expect(dubaiBounds.startIso).toBe("2026-12-02T20:00:00.000Z");
    expect(dubaiBounds.endIso).toBe("2026-12-03T19:59:59.999Z");
  });
});
