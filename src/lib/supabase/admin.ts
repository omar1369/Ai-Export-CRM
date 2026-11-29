import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase Admin Client using the Service Role / Secret Key.
 * Bypasses RLS for system operations:
 * - Provisioning initial organization + admin membership on registration.
 * - Generating and managing invitation records.
 * - Verifying invitation tokens and executing acceptance transactions.
 * 
 * CRITICAL RULE: NEVER import or expose this client in client components or to browser bundles.
 */
export function createAdminClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-project.supabase.co";
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "placeholder-service-key";

  return createSupabaseClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
