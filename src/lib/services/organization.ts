import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { ACTIVE_ORG_COOKIE, Role } from "@/lib/auth/authorization";

export interface CreateOrganizationInput {
  name: string;
  slug?: string;
  userId: string;
  userFullName?: string;
}

export interface UserOrganizationItem {
  id: string;
  name: string;
  slug: string;
  role: Role;
  status: string;
}

/**
 * Creates a slug from an organization name.
 * e.g., "Nile Valley Agri Exports" -> "nile-valley-agri-exports"
 */
export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `org-${Date.now().toString(36)}`;
}

/**
 * Creates an organization and assigns the user as the initial 'admin' member.
 * Safe server-side transactional execution using createAdminClient.
 */
export async function createOrganizationWithAdmin({
  name,
  slug,
  userId,
  userFullName,
}: CreateOrganizationInput): Promise<{
  organizationId: string;
  name: string;
  slug: string;
  role: Role;
}> {
  const adminClient = createAdminClient();
  const orgSlug = slugify(slug || name);

  // 1. Ensure profile exists for the user
  await adminClient.from("profiles").upsert(
    {
      id: userId,
      full_name: userFullName?.trim() || "Workspace Admin",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  // 2. Try calling the PostgreSQL RPC if available
  const { data: rpcData, error: rpcError } = await adminClient.rpc(
    "create_organization_with_admin",
    {
      org_name: name.trim(),
      org_slug: orgSlug,
      creator_user_id: userId,
      user_full_name: userFullName?.trim() || "Workspace Admin",
    }
  );

  if (!rpcError && rpcData) {
    const parsed = rpcData as {
      organization_id: string;
      organization_name: string;
      slug: string;
      role: Role;
    };
    return {
      organizationId: parsed.organization_id,
      name: parsed.organization_name,
      slug: parsed.slug,
      role: parsed.role,
    };
  }

  // 3. Fallback to direct sequential insert via admin client
  let finalSlug = orgSlug;
  const { data: existingSlug } = await adminClient
    .from("organizations")
    .select("id")
    .eq("slug", finalSlug)
    .maybeSingle();

  if (existingSlug) {
    finalSlug = `${orgSlug}-${Math.random().toString(36).substring(2, 6)}`;
  }

  const { data: org, error: orgError } = await adminClient
    .from("organizations")
    .insert({
      name: name.trim(),
      slug: finalSlug,
    })
    .select("id, name, slug")
    .single();

  if (orgError || !org) {
    throw new Error(`Failed to create organization: ${orgError?.message || "Unknown error"}`);
  }

  // Create default organization settings
  await adminClient.from("organization_settings").insert({
    organization_id: org.id,
    default_currency: "USD",
    default_timezone: "UTC",
  });

  // Create admin membership
  const { error: memberError } = await adminClient.from("memberships").insert({
    organization_id: org.id,
    user_id: userId,
    role: "admin",
    status: "active",
  });

  if (memberError) {
    // Clean up created org on membership failure
    await adminClient.from("organizations").delete().eq("id", org.id);
    throw new Error(`Failed to establish admin membership: ${memberError.message}`);
  }

  return {
    organizationId: org.id,
    name: org.name,
    slug: org.slug,
    role: "admin",
  };
}

/**
 * Returns all active organizations for a given user.
 */
export async function getUserOrganizations(
  userId: string
): Promise<UserOrganizationItem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("memberships")
    .select(
      `
      role,
      status,
      organizations (
        id,
        name,
        slug
      )
    `
    )
    .eq("user_id", userId)
    .eq("status", "active");

  if (error || !data) {
    return [];
  }

  interface Row {
    role: string;
    status: string;
    organizations: { id: string; name: string; slug: string } | null;
  }

  return (data as unknown as Row[])
    .filter((row) => row.organizations !== null)
    .map((row) => ({
      id: row.organizations!.id,
      name: row.organizations!.name,
      slug: row.organizations!.slug,
      role: row.role as Role,
      status: row.status,
    }));
}

/**
 * Switches the active organization by verifying membership and updating the secure cookie.
 */
export async function switchActiveOrganization(
  organizationId: string,
  userId: string
): Promise<boolean> {
  const supabase = await createClient();

  // Verify that the user has an active membership in the target organization
  const { data: membership, error } = await supabase
    .from("memberships")
    .select("id, role, status")
    .eq("organization_id", organizationId)
    .eq("user_id", userId)
    .eq("status", "active")
    .single();

  if (error || !membership) {
    return false;
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, organizationId, {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });

  return true;
}
