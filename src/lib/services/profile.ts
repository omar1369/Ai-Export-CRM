import { createClient } from "@/lib/supabase/server";
import { profileUpdateSchema, ProfileUpdateInput } from "@/lib/validation/auth";

export interface ProfileRecord {
  id: string;
  full_name: string;
  avatar_path: string | null;
  timezone: string;
  locale: string;
  created_at: string;
  updated_at: string;
}

/**
 * Retrieves a user profile by ID.
 * Enforces PostgreSQL RLS (caller can see own profile or colleagues in shared active orgs).
 */
export async function getProfile(userId: string): Promise<ProfileRecord | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_path, timezone, locale, created_at, updated_at")
    .eq("id", userId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as ProfileRecord;
}

/**
 * Updates a user profile.
 * Enforces that caller can update ONLY their own profile (enforced by RLS and caller check).
 */
export async function updateProfile(
  userId: string,
  rawInput: ProfileUpdateInput
): Promise<ProfileRecord> {
  const validated = profileUpdateSchema.parse(rawInput);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: validated.full_name,
      timezone: validated.timezone,
      locale: validated.locale,
      avatar_path: validated.avatar_path || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`Failed to update profile: ${error?.message || "Unknown error"}`);
  }

  return data as ProfileRecord;
}
