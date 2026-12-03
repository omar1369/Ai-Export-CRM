import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  Role,
  ForbiddenError,
  MemberPermissions,
  getDefaultPermissionsForRole,
} from "@/lib/auth/authorization";
import {
  createInvitation,
  revokeInvitation,
} from "@/lib/services/invitation";
import { InviteMemberInput, UpdateMemberPermissionsInput } from "@/lib/validation/team";

export interface TeamMemberItem {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string | null;
  avatarPath: string | null;
  timezone: string;
  role: Role;
  status: "active" | "suspended";
  permissions: MemberPermissions;
  joinedAt: string;
}

export interface PendingInvitationItem {
  id: string;
  email: string;
  role: Role;
  expiresAt: string;
  invitedByName: string | null;
  createdAt: string;
}

/**
 * Lists all team members in the organization.
 * Permitted for all authenticated members (employees, managers, admins).
 */
export async function listTeamMembers(orgId: string): Promise<TeamMemberItem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("memberships")
    .select(
      `
      id,
      organization_id,
      user_id,
      role,
      status,
      can_confirm_payments,
      can_view_internal_costs,
      can_approve_quotations,
      max_discount_pct,
      joined_at,
      profiles (
        id,
        full_name,
        avatar_path,
        timezone
      )
    `
    )
    .eq("organization_id", orgId)
    .order("joined_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to list team members: ${error.message}`);
  }

  const raw = (data || []) as unknown as Array<{
    id: string;
    user_id: string;
    role: string;
    status: string;
    can_confirm_payments?: boolean | null;
    can_view_internal_costs?: boolean | null;
    can_approve_quotations?: boolean | null;
    max_discount_pct?: number | string | null;
    joined_at: string;
    profiles?: {
      id?: string;
      full_name?: string;
      avatar_path?: string | null;
      timezone?: string;
    } | null;
  }>;

  return raw.map((m) => {
    const resolvedRole = m.role as Role;
    const defaults = getDefaultPermissionsForRole(resolvedRole);
    return {
      membershipId: String(m.id),
      userId: String(m.user_id),
      fullName: m.profiles?.full_name || "Team Member",
      email: null, // Private email kept separated from client profile view
      avatarPath: m.profiles?.avatar_path || null,
      timezone: m.profiles?.timezone || "UTC",
      role: resolvedRole,
      status: (m.status as "active" | "suspended") || "active",
      permissions: {
        canConfirmPayments:
          resolvedRole === "admin"
            ? true
            : typeof m.can_confirm_payments === "boolean"
            ? m.can_confirm_payments
            : defaults.canConfirmPayments,
        canViewInternalCosts:
          resolvedRole === "admin"
            ? true
            : typeof m.can_view_internal_costs === "boolean"
            ? m.can_view_internal_costs
            : defaults.canViewInternalCosts,
        canApproveQuotations:
          resolvedRole === "admin"
            ? true
            : typeof m.can_approve_quotations === "boolean"
            ? m.can_approve_quotations
            : defaults.canApproveQuotations,
        maxDiscountPct:
          resolvedRole === "admin"
            ? 100
            : m.max_discount_pct !== undefined && m.max_discount_pct !== null
            ? Number(m.max_discount_pct)
            : defaults.maxDiscountPct,
      },
      joinedAt: String(m.joined_at),
    };
  });
}

/**
 * Lists pending active invitations for the organization.
 * STRICT RULE: Admin only!
 */
export async function listPendingInvitations(
  orgId: string,
  callerRole: Role
): Promise<PendingInvitationItem[]> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can view pending invitations.");
  }

  const adminClient = createAdminClient();

  const { data, error } = await adminClient
    .from("invitations")
    .select(
      `
      id,
      email,
      role,
      expires_at,
      created_at,
      invited_by,
      inviter:profiles!invitations_invited_by_fkey (
        id,
        full_name
      )
    `
    )
    .eq("organization_id", orgId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to list pending invitations: ${error.message}`);
  }

  const raw = (data || []) as unknown as Array<{
    id: string;
    email: string;
    role: string;
    expires_at: string;
    created_at: string;
    inviter?: { id?: string; full_name?: string } | null;
  }>;

  return raw.map((inv) => ({
    id: String(inv.id),
    email: String(inv.email),
    role: inv.role as Role,
    expiresAt: String(inv.expires_at),
    invitedByName: inv.inviter?.full_name || null,
    createdAt: String(inv.created_at),
  }));
}

/**
 * Invites a new user to the organization.
 * STRICT RULE: Only Admins can invite new members.
 */
export async function inviteTeamMember(
  orgId: string,
  callerUserId: string,
  callerRole: Role,
  input: InviteMemberInput
): Promise<{
  invitationId: string;
  inviteUrl: string;
  expiresAt: string;
}> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can invite new members to the organization.");
  }

  return createInvitation({
    organizationId: orgId,
    email: input.email,
    role: input.role,
    invitedByUserId: callerUserId,
  });
}

/**
 * Updates a member's role (admin, manager, employee).
 * STRICT RULE: Admin only!
 * Protection: Cannot demote the last remaining admin in the organization.
 */
export async function updateMemberRole(
  orgId: string,
  callerUserId: string,
  callerRole: Role,
  targetMembershipId: string,
  newRole: Role
): Promise<TeamMemberItem> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can change member roles.");
  }

  const adminClient = createAdminClient();

  // 1. Fetch target membership
  const { data: target, error: targetError } = await adminClient
    .from("memberships")
    .select("id, organization_id, user_id, role, status")
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId)
    .single();

  if (targetError || !target) {
    throw new Error("Membership record not found.");
  }

  // 2. Prevent removing the last admin
  if (target.role === "admin" && newRole !== "admin") {
    const { count, error: countError } = await adminClient
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("role", "admin")
      .eq("status", "active");

    if (countError || (count !== null && count <= 1)) {
      throw new ForbiddenError("Cannot demote the last remaining active administrator in the organization.");
    }
  }

  // 3. Update role & align default granular permissions for the new role
  const defaults = getDefaultPermissionsForRole(newRole);
  const { error: updateError } = await adminClient
    .from("memberships")
    .update({
      role: newRole,
      can_confirm_payments: defaults.canConfirmPayments,
      can_view_internal_costs: defaults.canViewInternalCosts,
      can_approve_quotations: defaults.canApproveQuotations,
      max_discount_pct: defaults.maxDiscountPct,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId);

  if (updateError) {
    throw new Error(`Failed to update member role: ${updateError.message}`);
  }

  // 4. Return refreshed member
  const members = await listTeamMembers(orgId);
  const updated = members.find((m) => m.membershipId === targetMembershipId);
  if (!updated) {
    throw new Error("Failed to retrieve updated member");
  }
  return updated;
}

/**
 * Updates granular operational permissions on a team member.
 * STRICT RULE: Admin only!
 */
export async function updateMemberPermissions(
  orgId: string,
  callerRole: Role,
  targetMembershipId: string,
  permissions: UpdateMemberPermissionsInput
): Promise<TeamMemberItem> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can configure granular member permissions.");
  }

  const adminClient = createAdminClient();

  const { data: target, error: targetError } = await adminClient
    .from("memberships")
    .select("id, organization_id, role")
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId)
    .single();

  if (targetError || !target) {
    throw new Error("Membership record not found.");
  }

  if (target.role === "admin") {
    throw new ForbiddenError("Administrators always hold full workspace permissions.");
  }

  const { error: updateError } = await adminClient
    .from("memberships")
    .update({
      can_confirm_payments: permissions.can_confirm_payments,
      can_view_internal_costs: permissions.can_view_internal_costs,
      can_approve_quotations: permissions.can_approve_quotations,
      max_discount_pct: permissions.max_discount_pct,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId);

  if (updateError) {
    throw new Error(`Failed to update member permissions: ${updateError.message}`);
  }

  const members = await listTeamMembers(orgId);
  const updated = members.find((m) => m.membershipId === targetMembershipId);
  if (!updated) {
    throw new Error("Failed to retrieve updated member");
  }
  return updated;
}

/**
 * Updates a member's status (active vs suspended).
 * STRICT RULE: Admin only!
 * Protection: An admin cannot suspend themselves.
 */
export async function updateMemberStatus(
  orgId: string,
  callerUserId: string,
  callerRole: Role,
  targetMembershipId: string,
  newStatus: "active" | "suspended"
): Promise<TeamMemberItem> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can change member statuses.");
  }

  const adminClient = createAdminClient();

  const { data: target, error: targetError } = await adminClient
    .from("memberships")
    .select("id, user_id, role, status")
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId)
    .single();

  if (targetError || !target) {
    throw new Error("Membership record not found.");
  }

  if (target.user_id === callerUserId && newStatus === "suspended") {
    throw new ForbiddenError("You cannot suspend your own administrative account.");
  }

  const { error: updateError } = await adminClient
    .from("memberships")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId);

  if (updateError) {
    throw new Error(`Failed to update member status: ${updateError.message}`);
  }

  const members = await listTeamMembers(orgId);
  const updated = members.find((m) => m.membershipId === targetMembershipId);
  if (!updated) {
    throw new Error("Failed to retrieve updated member");
  }
  return updated;
}

/**
 * Removes a member from the organization.
 * STRICT RULE: Admin only!
 * Protection: Cannot remove the last remaining admin.
 */
export async function removeTeamMember(
  orgId: string,
  callerUserId: string,
  callerRole: Role,
  targetMembershipId: string
): Promise<void> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can remove members from the organization.");
  }

  const adminClient = createAdminClient();

  const { data: target, error: targetError } = await adminClient
    .from("memberships")
    .select("id, user_id, role")
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId)
    .single();

  if (targetError || !target) {
    throw new Error("Membership record not found.");
  }

  if (target.role === "admin") {
    const { count } = await adminClient
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("role", "admin")
      .eq("status", "active");

    if (count !== null && count <= 1) {
      throw new ForbiddenError("Cannot remove the last active administrator from the organization.");
    }
  }

  const { error: deleteError } = await adminClient
    .from("memberships")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", targetMembershipId);

  if (deleteError) {
    throw new Error(`Failed to remove team member: ${deleteError.message}`);
  }
}

/**
 * Revokes a pending invitation.
 * STRICT RULE: Admin only!
 */
export async function revokeTeamInvitation(
  orgId: string,
  callerRole: Role,
  invitationId: string
): Promise<void> {
  if (callerRole !== "admin") {
    throw new ForbiddenError("Only administrators can revoke invitations.");
  }

  await revokeInvitation({
    invitationId,
    organizationId: orgId,
  });
}
