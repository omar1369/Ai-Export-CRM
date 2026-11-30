import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getOrganizationSettings,
  updateOrganizationSettings,
  getUserProfileAndPreferences,
  updateUserProfileAndPreferences,
} from "./settings";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockSettingsDb {
  organizations: Record<string, unknown>[];
  organization_settings: Record<string, unknown>[];
  profiles: Record<string, unknown>[];
}

const db: MockSettingsDb = {
  organizations: [],
  organization_settings: [],
  profiles: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockSettingsDb) => ({
    select: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        const filtered = db[table].filter((r) => r[col1] === val1);
        return {
          single: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({
              data: item || null,
              error: item ? null : { message: "Not found" },
            });
          }),
          maybeSingle: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({ data: item || null, error: null });
          }),
        };
      }),
    })),
    update: vi.fn((updates: Record<string, unknown>) => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        const item = db[table].find((r) => r[col1] === val1);
        if (item) Object.assign(item, updates);
        return Promise.resolve({ error: null });
      }),
    })),
    upsert: vi.fn((data: Record<string, unknown>) => {
      const existing = db[table].find((r) => r.organization_id === data.organization_id);
      if (existing) {
        Object.assign(existing, data);
      } else {
        db[table].push(data);
      }
      return Promise.resolve({ error: null });
    }),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => createMockSupabase()),
}));

describe("Settings & Preferences Domain Service (Phase 9)", () => {
  const orgId = "11111111-1111-4111-8111-111111111111";
  const userId = "user-1111-1111-1111-111111111111";

  beforeEach(() => {
    db.organizations = [
      {
        id: orgId,
        name: "Nile Harvest Agricultural Exports",
        slug: "nile-harvest-exports",
        business_type: "Olive Oil & Citrus",
      },
    ];

    db.organization_settings = [
      {
        organization_id: orgId,
        default_currency: "USD",
        default_timezone: "Africa/Cairo",
        feature_flags: {},
        updated_at: new Date().toISOString(),
      },
    ];

    db.profiles = [
      {
        id: userId,
        full_name: "Karim Zaki",
        avatar_path: null,
        timezone: "Africa/Cairo",
        locale: "en",
        preferences: {
          theme: "system",
          date_format: "YYYY-MM-DD",
          email_notifications: true,
          in_app_notifications: true,
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
  });

  // 1. Organization Settings
  it("retrieves organization configuration and regional defaults", async () => {
    const settings = await getOrganizationSettings(orgId);
    expect(settings.name).toBe("Nile Harvest Agricultural Exports");
    expect(settings.slug).toBe("nile-harvest-exports");
    expect(settings.defaultCurrency).toBe("USD");
    expect(settings.defaultTimezone).toBe("Africa/Cairo");
  });

  it("admin can update organization name, currency, and timezone", async () => {
    const updated = await updateOrganizationSettings(orgId, "admin", {
      name: "Nile Harvest Global Ltd",
      default_currency: "EUR",
      default_timezone: "Europe/London",
      business_type: "Gourmet Foods",
    });

    expect(updated.name).toBe("Nile Harvest Global Ltd");
    expect(updated.defaultCurrency).toBe("EUR");
    expect(updated.defaultTimezone).toBe("Europe/London");
  });

  it("manager and employee are DENIED from updating organization settings", async () => {
    await expect(
      updateOrganizationSettings(orgId, "manager", {
        default_currency: "GBP",
        default_timezone: "Europe/London",
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      updateOrganizationSettings(orgId, "employee", {
        default_currency: "GBP",
        default_timezone: "Europe/London",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  // 2. User Profile and Preferences
  it("retrieves user profile and UI preferences with system defaults", async () => {
    const profile = await getUserProfileAndPreferences(userId, "karim@nileharvest.com");
    expect(profile.fullName).toBe("Karim Zaki");
    expect(profile.email).toBe("karim@nileharvest.com");
    expect(profile.preferences.theme).toBe("system");
    expect(profile.preferences.date_format).toBe("YYYY-MM-DD");
  });

  it("updates user profile, timezone, locale, and preferences", async () => {
    const updated = await updateUserProfileAndPreferences(userId, {
      full_name: "Karim Zaki (Senior Export Director)",
      timezone: "Asia/Dubai",
      locale: "ar",
      preferences: {
        theme: "dark",
        date_format: "DD/MM/YYYY",
        email_notifications: false,
        in_app_notifications: true,
      },
    });

    expect(updated.fullName).toBe("Karim Zaki (Senior Export Director)");
    expect(updated.timezone).toBe("Asia/Dubai");
    expect(updated.locale).toBe("ar");
    expect(updated.preferences.theme).toBe("dark");
    expect(updated.preferences.date_format).toBe("DD/MM/YYYY");
    expect(updated.preferences.email_notifications).toBe(false);
  });
});
