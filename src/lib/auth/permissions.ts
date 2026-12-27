export type Role = "admin" | "manager" | "employee" | "finance" | "logistics";

export interface MemberPermissions {
  canConfirmPayments: boolean;
  canViewInternalCosts: boolean;
  canApproveQuotations: boolean;
  maxDiscountPct: number;
}

/**
 * Returns baseline granular permission defaults for each workspace role.
 * Individual members can receive explicit Admin overrides on memberships.
 */
export function getDefaultPermissionsForRole(role: Role): MemberPermissions {
  if (role === "admin") {
    return {
      canConfirmPayments: true,
      canViewInternalCosts: true,
      canApproveQuotations: true,
      maxDiscountPct: 100,
    };
  }
  if (role === "finance") {
    return {
      canConfirmPayments: true,
      canViewInternalCosts: true,
      canApproveQuotations: false,
      maxDiscountPct: 0,
    };
  }
  if (role === "manager") {
    return {
      canConfirmPayments: false,
      canViewInternalCosts: false,
      canApproveQuotations: true,
      maxDiscountPct: 25,
    };
  }
  if (role === "logistics") {
    return {
      canConfirmPayments: false,
      canViewInternalCosts: false,
      canApproveQuotations: false,
      maxDiscountPct: 0,
    };
  }
  return {
    canConfirmPayments: false,
    canViewInternalCosts: false,
    canApproveQuotations: false,
    maxDiscountPct: 0,
  };
}

export function getRoleDisplayLabel(role: Role): string {
  if (role === "admin") return "Administrator";
  if (role === "manager") return "Trade Manager";
  if (role === "finance") return "Finance Specialist";
  if (role === "logistics") return "Logistics Officer";
  return "Export Representative";
}

/**
 * Shipment & Export Document Management Authority:
 */
export function canManageShipments(callerRole: Role): boolean {
  return callerRole === "admin" || callerRole === "manager" || callerRole === "logistics";
}

/**
 * Confirmed Option B Contact Permission Check:
 * - Active employees and finance users edit ONLY contacts assigned to them.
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

/**
 * Payment Receipt Confirmation Permission Check:
 * - Strictly restricted to Admin or Finance (or explicit Admin grant).
 */
export function canConfirmPayments(
  callerRole: Role,
  permissions?: MemberPermissions | null
): boolean {
  if (callerRole === "admin") return true;
  if (permissions) return Boolean(permissions.canConfirmPayments);
  return callerRole === "finance";
}

/**
 * Internal Cost & Margin Visibility Check:
 * - Strictly restricted to Admin, Finance, or explicit Admin grant.
 */
export function canViewInternalCosts(
  callerRole: Role,
  permissions?: MemberPermissions | null
): boolean {
  if (callerRole === "admin") return true;
  if (permissions) return Boolean(permissions.canViewInternalCosts);
  return callerRole === "finance";
}

/**
 * Quotation Approval Authority Check:
 */
export function canApproveQuotations(
  callerRole: Role,
  permissions?: MemberPermissions | null
): boolean {
  if (callerRole === "admin") return true;
  if (permissions) return Boolean(permissions.canApproveQuotations);
  return callerRole === "manager";
}

/**
 * Knowledge Library Publishing / Retirement Check:
 * - Only Admins and Trade Managers can approve or retire official company knowledge.
 */
export function canPublishKnowledge(callerRole: Role): boolean {
  return callerRole === "admin" || callerRole === "manager";
}
