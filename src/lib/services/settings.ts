import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import {
  ProfilePreferences,
  UpdateProfilePreferencesInput,
  UpdateOrganizationSettingsInput,
} from "@/lib/validation/settings";

export interface OrganizationSettingsRecord {
  organizationId: string;
  name: string;
  slug: string;
  businessType: string | null;
  defaultCurrency: string;
  defaultTimezone: string;
  defaultFollowupHours: number;
  defaultMaxDiscountPct: number;
  minGrossMarginPct: number | null;
  defaultIncoterm: string;
  sellerLegalName: string | null;
  sellerTaxId: string | null;
  sellerAddress: string | null;
  sellerBankDetails: string | null;
  featureFlags: Record<string, unknown>;
  updatedAt: string;
}

export interface UserProfileAndPreferences {
  id: string;
  fullName: string;
  email: string | null;
  avatarPath: string | null;
  timezone: string;
  locale: string;
  preferences: ProfilePreferences;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_PREFERENCES: ProfilePreferences = {
  theme: "system",
  date_format: "YYYY-MM-DD",
  email_notifications: true,
  in_app_notifications: true,
};

/**
 * Retrieves organization profile and regional defaults.
 */
export async function getOrganizationSettings(orgId: string): Promise<OrganizationSettingsRecord> {
  const supabase = await createClient();

  // 1. Fetch organization metadata
  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .select("id, name, slug, business_type")
    .eq("id", orgId)
    .single();

  if (orgError || !org) {
    throw new Error("Organization not found or inaccessible.");
  }

  // 2. Fetch or initialize settings
  const { data: settings } = await supabase
    .from("organization_settings")
    .select(
      "default_currency, default_timezone, default_followup_hours, default_max_discount_pct, min_gross_margin_pct, default_incoterm, seller_legal_name, seller_tax_id, seller_address, seller_bank_details, feature_flags, updated_at"
    )
    .eq("organization_id", orgId)
    .maybeSingle();

  return {
    organizationId: String(org.id),
    name: String(org.name),
    slug: String(org.slug),
    businessType: org.business_type ? String(org.business_type) : null,
    defaultCurrency: settings?.default_currency || "USD",
    defaultTimezone: settings?.default_timezone || "UTC",
    defaultFollowupHours:
      settings?.default_followup_hours !== undefined && settings?.default_followup_hours !== null
        ? Number(settings.default_followup_hours)
        : 24,
    defaultMaxDiscountPct:
      settings?.default_max_discount_pct !== undefined && settings?.default_max_discount_pct !== null
        ? Number(settings.default_max_discount_pct)
        : 10,
    minGrossMarginPct:
      settings?.min_gross_margin_pct !== undefined && settings?.min_gross_margin_pct !== null
        ? Number(settings.min_gross_margin_pct)
        : null,
    defaultIncoterm: settings?.default_incoterm || "FOB",
    sellerLegalName: settings?.seller_legal_name ? String(settings.seller_legal_name) : null,
    sellerTaxId: settings?.seller_tax_id ? String(settings.seller_tax_id) : null,
    sellerAddress: settings?.seller_address ? String(settings.seller_address) : null,
    sellerBankDetails: settings?.seller_bank_details ? String(settings.seller_bank_details) : null,
    featureFlags: (settings?.feature_flags as Record<string, unknown>) || {},
    updatedAt: settings?.updated_at || new Date().toISOString(),
  };
}

/**
 * Updates organization metadata and regional currency/timezone defaults.
 * STRICT RULE: Admin only!
 */
export async function updateOrganizationSettings(
  orgId: string,
  callerRole: Role,
  input: UpdateOrganizationSettingsInput
): Promise<OrganizationSettingsRecord> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can update organization settings.");
  }

  const adminClient = createAdminClient();
  const now = new Date().toISOString();

  // 1. Update organization name if provided
  if (input.name || input.business_type !== undefined) {
    const orgUpdates: Record<string, unknown> = { updated_at: now };
    if (input.name) orgUpdates.name = input.name.trim();
    if (input.business_type !== undefined) orgUpdates.business_type = input.business_type;

    await adminClient.from("organizations").update(orgUpdates).eq("id", orgId);
  }

  // 2. Upsert organization settings
  const { error: settingsError } = await adminClient.from("organization_settings").upsert(
    {
      organization_id: orgId,
      default_currency: (input.default_currency || "USD").trim().toUpperCase(),
      default_timezone: (input.default_timezone || "UTC").trim(),
      default_followup_hours: input.default_followup_hours ?? 24,
      default_max_discount_pct: input.default_max_discount_pct ?? 10,
      min_gross_margin_pct:
        input.min_gross_margin_pct === undefined ? null : input.min_gross_margin_pct,
      default_incoterm: (input.default_incoterm || "FOB").trim().toUpperCase(),
      seller_legal_name: input.seller_legal_name?.trim() || null,
      seller_tax_id: input.seller_tax_id?.trim() || null,
      seller_address: input.seller_address?.trim() || null,
      seller_bank_details: input.seller_bank_details?.trim() || null,
      updated_at: now,
    },
    { onConflict: "organization_id" }
  );

  if (settingsError) {
    throw new Error(`Failed to update organization settings: ${settingsError.message}`);
  }

  return getOrganizationSettings(orgId);
}

/**
 * Retrieves the current user profile, regional timezone, and UI preferences.
 */
export async function getUserProfileAndPreferences(
  userId: string,
  email: string | null = null
): Promise<UserProfileAndPreferences> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_path, timezone, locale, preferences, created_at, updated_at")
    .eq("id", userId)
    .single();

  if (error || !data) {
    throw new Error("User profile not found.");
  }

  const p = data as unknown as Record<string, unknown>;
  const rawPrefs = p.preferences as Partial<ProfilePreferences> | null;

  const preferences: ProfilePreferences = {
    theme: rawPrefs?.theme || DEFAULT_PREFERENCES.theme,
    date_format: rawPrefs?.date_format || DEFAULT_PREFERENCES.date_format,
    email_notifications:
      rawPrefs?.email_notifications !== undefined
        ? Boolean(rawPrefs.email_notifications)
        : DEFAULT_PREFERENCES.email_notifications,
    in_app_notifications:
      rawPrefs?.in_app_notifications !== undefined
        ? Boolean(rawPrefs.in_app_notifications)
        : DEFAULT_PREFERENCES.in_app_notifications,
  };

  return {
    id: String(p.id),
    fullName: String(p.full_name),
    email,
    avatarPath: p.avatar_path ? String(p.avatar_path) : null,
    timezone: String(p.timezone || "UTC"),
    locale: String(p.locale || "en"),
    preferences,
    createdAt: String(p.created_at),
    updatedAt: String(p.updated_at),
  };
}

/**
 * Updates user profile and preferences.
 */
export async function updateUserProfileAndPreferences(
  userId: string,
  input: UpdateProfilePreferencesInput
): Promise<UserProfileAndPreferences> {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const updates: Record<string, unknown> = {
    full_name: input.full_name.trim(),
    timezone: input.timezone.trim(),
    locale: input.locale || "en",
    updated_at: now,
  };

  if (input.avatar_path !== undefined) {
    updates.avatar_path = input.avatar_path;
  }

  if (input.preferences) {
    updates.preferences = input.preferences;
  }

  const { error } = await supabase.from("profiles").update(updates).eq("id", userId);

  if (error) {
    throw new Error(`Failed to update profile: ${error.message}`);
  }

  return getUserProfileAndPreferences(userId);
}
