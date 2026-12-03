import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { Role, getDefaultPermissionsForRole } from "@/lib/auth/authorization";

export interface CreateInvitationParams {
  organizationId: string;
  email: string;
  role: Role;
  invitedByUserId: string;
}

export interface InvitationValidationResult {
  valid: boolean;
  reason?: "NOT_FOUND" | "EXPIRED" | "REVOKED" | "ALREADY_ACCEPTED";
  invitation?: {
    id: string;
    organization_id: string;
    organization_name: string;
    email: string;
    role: Role;
    expires_at: string;
  };
}

/**
 * Computes the SHA-256 hash of a raw invitation token.
 * Tokens are NEVER stored in plaintext in the database.
 */
export function hashInvitationToken(token: string): string {
  return crypto.createHash("sha256").update(token.trim()).digest("hex");
}

/**
 * Generates a high-entropy, cryptographically secure 32-byte URL-safe invitation token.
 */
export function generateInvitationToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Creates an invitation for an email address with a 7-day expiration.
 * Stores only the SHA-256 hash in the database.
 * Returns the raw token for delivery via email or admin link.
 */
export async function createInvitation({
  organizationId,
  email,
  role,
  invitedByUserId,
}: CreateInvitationParams): Promise<{
  invitationId: string;
  rawToken: string;
  inviteUrl: string;
  expiresAt: string;
}> {
  const adminClient = createAdminClient();
  const rawToken = generateInvitationToken();
  const tokenHash = hashInvitationToken(rawToken);

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // Invalidate any existing pending unaccepted invitation for this email in this org
  await adminClient
    .from("invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("organization_id", organizationId)
    .eq("email", email.toLowerCase().trim())
    .is("accepted_at", null)
    .is("revoked_at", null);

  const { data, error } = await adminClient
    .from("invitations")
    .insert({
      organization_id: organizationId,
      email: email.toLowerCase().trim(),
      role,
      token_hash: tokenHash,
      expires_at: expiresAt,
      invited_by: invitedByUserId,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create invitation: ${error?.message || "Unknown error"}`);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteUrl = `${appUrl}/invite/${rawToken}`;

  return {
    invitationId: data.id,
    rawToken,
    inviteUrl,
    expiresAt,
  };
}

/**
 * Validates an invitation token without consuming it.
 * Verifies existence, expiration, revocation, and prior acceptance.
 */
export async function getInvitationByToken(
  rawToken: string
): Promise<InvitationValidationResult> {
  if (!rawToken || rawToken.trim().length < 10) {
    return { valid: false, reason: "NOT_FOUND" };
  }

  const adminClient = createAdminClient();
  const tokenHash = hashInvitationToken(rawToken);

  const { data, error } = await adminClient
    .from("invitations")
    .select(
      `
      id,
      organization_id,
      email,
      role,
      expires_at,
      accepted_at,
      revoked_at,
      organizations (
        name
      )
    `
    )
    .eq("token_hash", tokenHash)
    .single();

  if (error || !data) {
    return { valid: false, reason: "NOT_FOUND" };
  }

  if (data.revoked_at) {
    return { valid: false, reason: "REVOKED" };
  }

  if (data.accepted_at) {
    return { valid: false, reason: "ALREADY_ACCEPTED" };
  }

  const isExpired = new Date(data.expires_at) < new Date();
  if (isExpired) {
    return { valid: false, reason: "EXPIRED" };
  }

  const orgRecord = data.organizations as unknown as { name: string } | null;

  return {
    valid: true,
    invitation: {
      id: data.id,
      organization_id: data.organization_id,
      organization_name: orgRecord?.name || "Organization",
      email: data.email,
      role: data.role as Role,
      expires_at: data.expires_at,
    },
  };
}

/**
 * Consumes an invitation and grants the user active membership in the organization.
 */
export async function acceptInvitation({
  rawToken,
  userId,
}: {
  rawToken: string;
  userId: string;
}): Promise<{ organizationId: string; role: Role }> {
  const validation = await getInvitationByToken(rawToken);
  if (!validation.valid || !validation.invitation) {
    throw new Error(`Cannot accept invitation: ${validation.reason || "INVALID_TOKEN"}`);
  }

  const { id: invitationId, organization_id, role } = validation.invitation;
  const adminClient = createAdminClient();

  // 1. Check if user is already a member
  const { data: existingMembership } = await adminClient
    .from("memberships")
    .select("id, status")
    .eq("organization_id", organization_id)
    .eq("user_id", userId)
    .maybeSingle();

  if (existingMembership) {
    if (existingMembership.status === "active") {
      // Already an active member; mark invitation accepted
      await adminClient
        .from("invitations")
        .update({ accepted_at: new Date().toISOString() })
        .eq("id", invitationId);

      return { organizationId: organization_id, role };
    }
  }

  // 2. Mark invitation accepted
  const { error: inviteUpdateError } = await adminClient
    .from("invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invitationId)
    .is("accepted_at", null);

  if (inviteUpdateError) {
    throw new Error("Invitation could not be accepted. It may have already been consumed.");
  }

  // 3. Create or activate membership with role default permissions
  const defaults = getDefaultPermissionsForRole(role);
  const { error: memberError } = await adminClient.from("memberships").upsert(
    {
      organization_id,
      user_id: userId,
      role,
      status: "active",
      joined_at: new Date().toISOString(),
      can_confirm_payments: defaults.canConfirmPayments,
      can_view_internal_costs: defaults.canViewInternalCosts,
      can_approve_quotations: defaults.canApproveQuotations,
      max_discount_pct: defaults.maxDiscountPct,
    },
    { onConflict: "organization_id,user_id" }
  );

  if (memberError) {
    throw new Error(`Failed to activate membership: ${memberError.message}`);
  }

  return { organizationId: organization_id, role };
}

/**
 * Revokes an active invitation. Must be executed by an Admin.
 */
export async function revokeInvitation({
  invitationId,
  organizationId,
}: {
  invitationId: string;
  organizationId: string;
}): Promise<void> {
  const adminClient = createAdminClient();

  const { error } = await adminClient
    .from("invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", invitationId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(`Failed to revoke invitation: ${error.message}`);
  }
}
