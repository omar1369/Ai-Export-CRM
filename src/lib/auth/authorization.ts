import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export type Role = "admin" | "manager" | "employee";

export interface UserProfile {
  id: string;
  full_name: string;
  avatar_path?: string | null;
  timezone: string;
  locale: string;
}

export interface OrganizationContext {
  id: string;
  name: string;
  slug: string;
  role: Role;
}

export interface AuthContext {
  userId: string;
  email: string;
  profile: UserProfile;
  organization: OrganizationContext;
  role: Role;
}

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "The requested resource does not exist or you do not have permission to view it") {
    super(message);
    this.name = "NotFoundError";
  }
}

export const ACTIVE_ORG_COOKIE = "active_org_id";

/**
 * Retrieves the current authenticated user and their active organization context.
 * Resolves active organization from:
 * 1. Explicit active_org_id cookie (if user has active membership in it)
 * 2. First active membership
 * 
 * Returns null if unauthenticated or user has no active organization memberships.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  // 1. Fetch user's profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_path, timezone, locale")
    .eq("id", user.id)
    .single();

  const safeProfile: UserProfile = profile || {
    id: user.id,
    full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "User",
    timezone: "UTC",
    locale: "en",
  };

  // 2. Fetch user's active memberships
  const { data: memberships } = await supabase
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
    .eq("user_id", user.id)
    .eq("status", "active");

  if (!memberships || memberships.length === 0) {
    return null;
  }

  // 3. Resolve active organization from cookie or default
  const cookieStore = await cookies();
  const preferredOrgId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;

  interface MembershipRow {
    role: string;
    status: string;
    organizations: { id: string; name: string; slug: string } | null;
  }

  const typedMemberships = memberships as unknown as MembershipRow[];

  let activeMembership = preferredOrgId
    ? typedMemberships.find((m) => m.organizations?.id === preferredOrgId)
    : null;

  if (!activeMembership) {
    activeMembership = typedMemberships[0];
  }

  if (!activeMembership || !activeMembership.organizations) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email || "",
    profile: safeProfile,
    organization: {
      id: activeMembership.organizations.id,
      name: activeMembership.organizations.name,
      slug: activeMembership.organizations.slug,
      role: activeMembership.role as Role,
    },
    role: activeMembership.role as Role,
  };
}

/**
 * Requires an authenticated user session.
 * Throws UnauthorizedError if caller is not authenticated.
 */
export async function requireAuth(): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) {
    throw new UnauthorizedError();
  }
  return context;
}

/**
 * Requires the caller to hold one of the specified roles in their active organization.
 * Throws ForbiddenError if caller does not hold the required role.
 */
export async function requireOrgRole(allowedRoles: Role[]): Promise<AuthContext> {
  const context = await requireAuth();
  if (!allowedRoles.includes(context.role)) {
    throw new ForbiddenError(
      `Action requires one of the following roles: ${allowedRoles.join(", ")}`
    );
  }
  return context;
}

/**
 * Requires the caller to hold the 'admin' role in their active organization.
 */
export async function requireOrgAdmin(): Promise<AuthContext> {
  return requireOrgRole(["admin"]);
}

/**
 * Confirmed Option B Contact Permission Check:
 * - Active employees can read all contacts in their organization.
 * - Active employees can edit ONLY contacts assigned to them.
 * - Managers and Admins can edit any contact in their organization.
 */
export function canEditContact({
  assignedToUserId,
  callerUserId,
  callerRole,
}: {
  assignedToUserId?: string | null;
  callerUserId: string;
  callerRole: Role;
}): boolean {
  if (callerRole === "admin" || callerRole === "manager") {
    return true;
  }
  // Employee role
  return assignedToUserId === callerUserId;
}

/**
 * Contact Deletion / Archival Permission Check:
 * - Only Admins and Managers can delete/archive contacts.
 */
export function canDeleteContact(callerRole: Role): boolean {
  return callerRole === "admin" || callerRole === "manager";
}

/**
 * Member Invitation / Management Permission Check:
 * - Only Admins can invite or manage members.
 */
export function canManageMembers(callerRole: Role): boolean {
  return callerRole === "admin";
}
