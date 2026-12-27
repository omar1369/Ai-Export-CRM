"use client";

import * as React from "react";
import {
  UsersRound,
  UserPlus,
  UserCheck,
  UserX,
  Clock,
  Trash2,
  Copy,
  Check,
  AlertCircle,
  Lock,
  Mail,
} from "lucide-react";
import { Role, getRoleDisplayLabel } from "@/lib/auth/permissions";
import { TeamMemberItem, PendingInvitationItem } from "@/lib/services/team";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface TeamDirectoryViewProps {
  initialMembers: TeamMemberItem[];
  initialInvitations: PendingInvitationItem[];
  currentUserId: string;
  currentUserRole: Role;
  organizationName: string;
}

export function TeamDirectoryView({
  initialMembers,
  initialInvitations,
  currentUserId,
  currentUserRole,
  organizationName,
}: TeamDirectoryViewProps) {
  const isAdmin = currentUserRole === "admin";
  const [members, setMembers] = React.useState<TeamMemberItem[]>(initialMembers);
  const [invitations, setInvitations] = React.useState<PendingInvitationItem[]>(initialInvitations);
  const [search, setSearch] = React.useState("");

  // Modal: Invite Member
  const [isInviteOpen, setIsInviteOpen] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<Role>("employee");
  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [isSubmittingInvite, setIsSubmittingInvite] = React.useState(false);
  const [createdInviteUrl, setCreatedInviteUrl] = React.useState<string | null>(null);
  const [copiedLink, setCopiedLink] = React.useState(false);

  // Modal: Change Role
  const [roleModalMember, setRoleModalMember] = React.useState<TeamMemberItem | null>(null);
  const [targetRole, setTargetRole] = React.useState<Role>("employee");
  const [roleError, setRoleError] = React.useState<string | null>(null);
  const [isSubmittingRole, setIsSubmittingRole] = React.useState(false);

  // Modal: Granular Permissions
  const [permModalMember, setPermModalMember] = React.useState<TeamMemberItem | null>(null);
  const [permConfirmPayments, setPermConfirmPayments] = React.useState(false);
  const [permViewCosts, setPermViewCosts] = React.useState(false);
  const [permApproveQuotes, setPermApproveQuotes] = React.useState(false);
  const [permMaxDiscount, setPermMaxDiscount] = React.useState("0");
  const [permError, setPermError] = React.useState<string | null>(null);
  const [isSubmittingPerm, setIsSubmittingPerm] = React.useState(false);

  // Modal: Change Status (Suspend / Activate)
  const [statusModalMember, setStatusModalMember] = React.useState<TeamMemberItem | null>(null);
  const [targetStatus, setTargetStatus] = React.useState<"active" | "suspended">("suspended");
  const [statusError, setStatusError] = React.useState<string | null>(null);
  const [isSubmittingStatus, setIsSubmittingStatus] = React.useState(false);

  // Modal: Remove Member
  const [removeModalMember, setRemoveModalMember] = React.useState<TeamMemberItem | null>(null);
  const [removeError, setRemoveError] = React.useState<string | null>(null);
  const [isSubmittingRemove, setIsSubmittingRemove] = React.useState(false);

  // Modal: Revoke Invitation
  const [revokeModalInv, setRevokeModalInv] = React.useState<PendingInvitationItem | null>(null);
  const [revokeError, setRevokeError] = React.useState<string | null>(null);
  const [isSubmittingRevoke, setIsSubmittingRevoke] = React.useState(false);

  // Filtered members by search
  const filteredMembers = React.useMemo(() => {
    const s = search.toLowerCase().trim();
    if (!s) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(s) ||
        m.role.toLowerCase().includes(s) ||
        m.status.toLowerCase().includes(s)
    );
  }, [members, search]);

  // Refresh members from API
  const refreshMembers = async () => {
    try {
      const res = await fetch("/api/team/members");
      if (res.ok) {
        const json = await res.json();
        if (json.data?.members) setMembers(json.data.members);
      }
    } catch (err) {
      console.error("Failed to refresh members:", err);
    }
  };

  // Refresh invitations from API
  const refreshInvitations = async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/team/invitations");
      if (res.ok) {
        const json = await res.json();
        if (json.data?.invitations) setInvitations(json.data.invitations);
      }
    } catch (err) {
      console.error("Failed to refresh invitations:", err);
    }
  };

  // Handle Invite Member Submission
  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      setInviteError("Please enter an email address.");
      return;
    }

    setIsSubmittingInvite(true);
    setInviteError(null);

    try {
      const res = await fetch("/api/team/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to create invitation");
      }

      const json = await res.json();
      setCreatedInviteUrl(json.data?.inviteUrl || null);
      await refreshInvitations();
    } catch (err: unknown) {
      setInviteError(err instanceof Error ? err.message : "Error creating invitation");
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  // Copy invitation link
  const handleCopyInviteLink = () => {
    if (!createdInviteUrl) return;
    navigator.clipboard.writeText(createdInviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Handle Confirm Change Role
  const handleConfirmRoleChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleModalMember) return;

    setIsSubmittingRole(true);
    setRoleError(null);

    try {
      const res = await fetch(`/api/team/members/${roleModalMember.membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update role");
      }

      setRoleModalMember(null);
      await refreshMembers();
    } catch (err: unknown) {
      setRoleError(err instanceof Error ? err.message : "Error updating role");
    } finally {
      setIsSubmittingRole(false);
    }
  };

  // Handle Confirm Status Toggle
  const handleConfirmStatusChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalMember) return;

    setIsSubmittingStatus(true);
    setStatusError(null);

    try {
      const res = await fetch(`/api/team/members/${statusModalMember.membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update member status");
      }

      setStatusModalMember(null);
      await refreshMembers();
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : "Error updating status");
    } finally {
      setIsSubmittingStatus(false);
    }
  };

  // Handle Confirm Remove Member
  const handleConfirmRemoveMember = async () => {
    if (!removeModalMember) return;

    setIsSubmittingRemove(true);
    setRemoveError(null);

    try {
      const res = await fetch(`/api/team/members/${removeModalMember.membershipId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to remove member");
      }

      setRemoveModalMember(null);
      await refreshMembers();
    } catch (err: unknown) {
      setRemoveError(err instanceof Error ? err.message : "Error removing member");
    } finally {
      setIsSubmittingRemove(false);
    }
  };

  // Handle Confirm Revoke Invitation
  const handleConfirmRevokeInvite = async () => {
    if (!revokeModalInv) return;

    setIsSubmittingRevoke(true);
    setRevokeError(null);

    try {
      const res = await fetch(`/api/team/invitations/${revokeModalInv.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to revoke invitation");
      }

      setRevokeModalInv(null);
      await refreshInvitations();
    } catch (err: unknown) {
      setRevokeError(err instanceof Error ? err.message : "Error revoking invitation");
    } finally {
      setIsSubmittingRevoke(false);
    }
  };

  // Handle Confirm Granular Permissions Update
  const handleConfirmPermissionsChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permModalMember) return;

    setIsSubmittingPerm(true);
    setPermError(null);

    const parsedDiscount = Math.min(100, Math.max(0, Number(permMaxDiscount) || 0));

    try {
      const res = await fetch(`/api/team/members/${permModalMember.membershipId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          permissions: {
            can_confirm_payments: permConfirmPayments,
            can_view_internal_costs: permViewCosts,
            can_approve_quotations: permApproveQuotes,
            max_discount_pct: parsedDiscount,
          },
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update permissions");
      }

      setPermModalMember(null);
      await refreshMembers();
    } catch (err: unknown) {
      setPermError(err instanceof Error ? err.message : "Error updating permissions");
    } finally {
      setIsSubmittingPerm(false);
    }
  };

  const getRoleBadgeVariant = (role: Role) => {
    if (role === "admin") return "default";
    if (role === "manager") return "secondary";
    if (role === "finance") return "info";
    if (role === "logistics") return "secondary";
    return "outline";
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <UsersRound className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Team & Seats</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage organization members, seat allocation, and administrative role boundaries for {organizationName}.
          </p>
        </div>

        {isAdmin ? (
          <Button
            onClick={() => {
              setInviteEmail("");
              setInviteRole("employee");
              setCreatedInviteUrl(null);
              setInviteError(null);
              setIsInviteOpen(true);
            }}
            className="gap-2"
          >
            <UserPlus className="h-4 w-4" />
            Invite Member
          </Button>
        ) : (
          <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" />
            <span>Member Directory (Admin-managed)</span>
          </div>
        )}
      </div>

      {/* Permission Transparency Card */}
      {!isAdmin && (
        <div className="rounded-lg border border-amber-300 bg-amber-50/60 p-3.5 dark:border-amber-900 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Role-Based Access Control: </span>
            {currentUserRole === "manager"
              ? "As a Manager, you can view the team directory and member statuses. Only Organization Administrators are authorized to invite members, modify roles, or suspend accounts."
              : "As an Employee, you can view your team directory colleagues. Seat allocation and role assignments are managed by organization administrators."}
          </div>
        </div>
      )}

      {/* Main Tabs (Directory vs Pending Invitations) */}
      <Tabs defaultValue="members" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="members" className="gap-1.5">
              <UserCheck className="h-3.5 w-3.5" />
              <span>Active Members ({members.length})</span>
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="invitations" className="gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                <span>Pending Invites ({invitations.length})</span>
              </TabsTrigger>
            )}
          </TabsList>

          {/* Search Box */}
          <div className="w-full sm:w-64">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter members by name..."
              className="h-9 text-xs"
            />
          </div>
        </div>

        {/* TAB 1: MEMBERS DIRECTORY */}
        <TabsContent value="members" className="space-y-4">
          <Card className="overflow-hidden border">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/60 text-muted-foreground font-medium border-b">
                  <tr>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Permissions</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Timezone</th>
                    <th className="py-3 px-4">Joined</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Admin Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 7 : 6} className="py-8 text-center text-muted-foreground">
                        No team members found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((member) => {
                      const isSelf = member.userId === currentUserId;
                      return (
                        <tr key={member.membershipId} className="hover:bg-muted/30 transition-colors">
                          {/* Member info */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">
                                {member.fullName.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-semibold text-foreground flex items-center gap-1.5">
                                  <span>{member.fullName}</span>
                                  {isSelf && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                      You
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Role */}
                          <td className="py-3.5 px-4">
                            <Badge variant={getRoleBadgeVariant(member.role)} className="text-[11px]">
                              {getRoleDisplayLabel(member.role)}
                            </Badge>
                          </td>

                          {/* Granular Permissions */}
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1">
                              {member.permissions.canConfirmPayments && (
                                <Badge variant="success" className="text-[10px] px-1.5 py-0">
                                  Payments
                                </Badge>
                              )}
                              {member.permissions.canViewInternalCosts && (
                                <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                                  Costs
                                </Badge>
                              )}
                              {member.permissions.canApproveQuotations && (
                                <Badge variant="info" className="text-[10px] px-1.5 py-0">
                                  Quotes {member.permissions.maxDiscountPct}%
                                </Badge>
                              )}
                              {!member.permissions.canConfirmPayments &&
                                !member.permissions.canViewInternalCosts &&
                                !member.permissions.canApproveQuotations && (
                                  <span className="text-[11px] text-muted-foreground">Standard CRM</span>
                                )}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 font-medium ${
                                member.status === "active"
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-rose-700 dark:text-rose-400"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  member.status === "active" ? "bg-emerald-500" : "bg-rose-500"
                                }`}
                              />
                              <span className="capitalize">{member.status}</span>
                            </span>
                          </td>

                          {/* Timezone */}
                          <td className="py-3.5 px-4 text-muted-foreground">{member.timezone}</td>

                          {/* Joined Date */}
                          <td className="py-3.5 px-4 text-muted-foreground">
                            {new Date(member.joinedAt).toLocaleDateString()}
                          </td>

                          {/* Admin Actions */}
                          {isAdmin && (
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[11px] px-2.5"
                                  onClick={() => {
                                    setRoleModalMember(member);
                                    setTargetRole(member.role);
                                    setRoleError(null);
                                  }}
                                  title="Change Role"
                                >
                                  Change Role
                                </Button>

                                {member.role !== "admin" && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-[11px] px-2.5"
                                    onClick={() => {
                                      setPermModalMember(member);
                                      setPermConfirmPayments(member.permissions.canConfirmPayments);
                                      setPermViewCosts(member.permissions.canViewInternalCosts);
                                      setPermApproveQuotes(member.permissions.canApproveQuotations);
                                      setPermMaxDiscount(String(member.permissions.maxDiscountPct));
                                      setPermError(null);
                                    }}
                                    title="Configure Granular Permissions"
                                  >
                                    Permissions
                                  </Button>
                                )}

                                {!isSelf && (
                                  <>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-7 text-[11px] px-2"
                                      onClick={() => {
                                        setStatusModalMember(member);
                                        setTargetStatus(member.status === "active" ? "suspended" : "active");
                                        setStatusError(null);
                                      }}
                                      title={member.status === "active" ? "Suspend Member" : "Activate Member"}
                                    >
                                      {member.status === "active" ? (
                                        <UserX className="h-3.5 w-3.5 text-amber-600" />
                                      ) : (
                                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                                      )}
                                    </Button>

                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-7 text-[11px] px-2 text-destructive hover:bg-destructive/10"
                                      onClick={() => {
                                        setRemoveModalMember(member);
                                        setRemoveError(null);
                                      }}
                                      title="Remove Member"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 2: PENDING INVITATIONS (Admin Only) */}
        {isAdmin && (
          <TabsContent value="invitations" className="space-y-4">
            <Card className="overflow-hidden border">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/60 text-muted-foreground font-medium border-b">
                    <tr>
                      <th className="py-3 px-4">Invited Email</th>
                      <th className="py-3 px-4">Assigned Role</th>
                      <th className="py-3 px-4">Invited By</th>
                      <th className="py-3 px-4">Sent At</th>
                      <th className="py-3 px-4">Expires At</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invitations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          No pending invitations. All invited members have accepted or expired.
                        </td>
                      </tr>
                    ) : (
                      invitations.map((inv) => (
                        <tr key={inv.id} className="hover:bg-muted/30 transition-colors">
                          <td className="py-3.5 px-4 font-semibold text-foreground">
                            <div className="flex items-center gap-2">
                              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                              <span>{inv.email}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge variant={getRoleBadgeVariant(inv.role)} className="capitalize text-[11px]">
                              {inv.role}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground">{inv.invitedByName || "Admin"}</td>
                          <td className="py-3.5 px-4 text-muted-foreground">
                            {new Date(inv.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4 text-muted-foreground">
                            {new Date(inv.expiresAt).toLocaleDateString()}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-[11px] px-2.5 text-destructive hover:bg-destructive/10"
                              onClick={() => {
                                setRevokeModalInv(inv);
                                setRevokeError(null);
                              }}
                            >
                              Revoke
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* MODAL: INVITE MEMBER */}
      <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleInviteSubmit}>
            <DialogHeader>
              <DialogTitle>Invite Team Member</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-3">
              {inviteError && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{inviteError}</div>
              )}

              {createdInviteUrl ? (
                <div className="space-y-3 rounded-md bg-muted/40 p-4 border">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold text-sm">
                    <Check className="h-4 w-4" />
                    <span>Invitation Generated Successfully</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Share this cryptographically secure 7-day onboarding link with the invitee:
                  </p>
                  <div className="flex items-center gap-2">
                    <Input readOnly value={createdInviteUrl} className="text-xs font-mono select-all" />
                    <Button type="button" size="sm" onClick={handleCopyInviteLink} className="gap-1.5 shrink-0">
                      {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedLink ? "Copied" : "Copy"}</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <FormField label="Email Address" required>
                    <Input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="colleague@yourcompany.com"
                      required
                    />
                  </FormField>

                  <FormField label="Role Assignment" required>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as Role)}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="employee">Employee (View all contacts; edit assigned only)</option>
                      <option value="manager">Manager (Manage all leads, tasks & deals; approve knowledge)</option>
                      <option value="finance">Finance Specialist (Confirm payments &amp; view internal margins)</option>
                      <option value="logistics">Logistics Officer (Manage shipments &amp; export documents only)</option>
                      <option value="admin">Administrator (Full team & workspace settings authority)</option>
                    </select>
                  </FormField>

                  <p className="text-[11px] text-muted-foreground">
                    Invitations expire automatically after 7 days and can be revoked at any time.
                  </p>
                </>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>
                {createdInviteUrl ? "Done" : "Cancel"}
              </Button>
              {!createdInviteUrl && (
                <Button type="submit" disabled={isSubmittingInvite}>
                  {isSubmittingInvite ? "Generating Invite..." : "Create Invitation"}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: CHANGE ROLE */}
      <Dialog open={Boolean(roleModalMember)} onOpenChange={(open) => !open && setRoleModalMember(null)}>
        <DialogContent className="max-w-md">
          {roleModalMember && (
            <form onSubmit={handleConfirmRoleChange}>
              <DialogHeader>
                <DialogTitle>Change Member Role</DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-3">
                {roleError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{roleError}</div>
                )}

                <div className="rounded-md border bg-muted/40 p-3 text-sm">
                  <div className="font-semibold text-foreground">{roleModalMember.fullName}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Current Role:</span>
                    <Badge variant={getRoleBadgeVariant(roleModalMember.role)} className="capitalize">
                      {roleModalMember.role}
                    </Badge>
                  </div>
                </div>

                <FormField label="Select New Role" required>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value as Role)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="employee">Employee</option>
                    <option value="manager">Manager</option>
                    <option value="finance">Finance Specialist</option>
                    <option value="logistics">Logistics Officer</option>
                    <option value="admin">Administrator</option>
                  </select>
                </FormField>

                <p className="text-[11px] text-muted-foreground">
                  Role adjustments take effect immediately across all active tenant queries and RLS policies.
                </p>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setRoleModalMember(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmittingRole || targetRole === roleModalMember.role}>
                  {isSubmittingRole ? "Saving..." : "Update Role"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: GRANULAR PERMISSIONS */}
      <Dialog open={Boolean(permModalMember)} onOpenChange={(open) => !open && setPermModalMember(null)}>
        <DialogContent className="max-w-md">
          {permModalMember && (
            <form onSubmit={handleConfirmPermissionsChange}>
              <DialogHeader>
                <DialogTitle>Granular Operational Permissions</DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-3">
                {permError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{permError}</div>
                )}

                <div className="rounded-md border bg-muted/40 p-3 text-xs">
                  <div className="font-semibold text-foreground">{permModalMember.fullName}</div>
                  <div className="text-muted-foreground mt-0.5">
                    Role: {getRoleDisplayLabel(permModalMember.role)}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="flex items-start justify-between gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/30">
                    <div>
                      <div className="text-xs font-semibold text-foreground">Confirm Funds Received</div>
                      <div className="text-[11px] text-muted-foreground">
                        Authorize marking buyer payments as Finance Confirmed (separate from Sales rep reports).
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={permConfirmPayments}
                      onChange={(e) => setPermConfirmPayments(e.target.checked)}
                      className="h-4 w-4 mt-0.5 rounded border-input text-primary"
                    />
                  </label>

                  <label className="flex items-start justify-between gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/30">
                    <div>
                      <div className="text-xs font-semibold text-foreground">View Internal Costs & Margins</div>
                      <div className="text-[11px] text-muted-foreground">
                        Reveal internal COGS, markup %, and gross margin % drawers on quotations.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={permViewCosts}
                      onChange={(e) => setPermViewCosts(e.target.checked)}
                      className="h-4 w-4 mt-0.5 rounded border-input text-primary"
                    />
                  </label>

                  <label className="flex items-start justify-between gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/30">
                    <div>
                      <div className="text-xs font-semibold text-foreground">Approve Quotations</div>
                      <div className="text-[11px] text-muted-foreground">
                        Authorize approving buyer quotations before formal PDF release.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={permApproveQuotes}
                      onChange={(e) => setPermApproveQuotes(e.target.checked)}
                      className="h-4 w-4 mt-0.5 rounded border-input text-primary"
                    />
                  </label>

                  <FormField label="Max Self-Approval Discount Cap (%)">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={permMaxDiscount}
                      onChange={(e) => setPermMaxDiscount(e.target.value)}
                      className="text-xs tabular-nums"
                    />
                  </FormField>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPermModalMember(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmittingPerm}>
                  {isSubmittingPerm ? "Saving..." : "Save Permissions"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: SUSPEND / ACTIVATE */}
      <Dialog open={Boolean(statusModalMember)} onOpenChange={(open) => !open && setStatusModalMember(null)}>
        <DialogContent className="max-w-md">
          {statusModalMember && (
            <form onSubmit={handleConfirmStatusChange}>
              <DialogHeader>
                <DialogTitle>
                  {targetStatus === "suspended" ? "Suspend Member Access" : "Activate Member Access"}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-3 py-3">
                {statusError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{statusError}</div>
                )}

                <p className="text-sm text-foreground">
                  Are you sure you want to{" "}
                  <span className="font-semibold">{targetStatus === "suspended" ? "suspend" : "reactivate"}</span>{" "}
                  access for <span className="font-semibold">{statusModalMember.fullName}</span>?
                </p>

                <p className="text-xs text-muted-foreground">
                  {targetStatus === "suspended"
                    ? "Suspended members cannot log in or view organization data until an administrator reactivates their account."
                    : "Reactivating this member restores full access according to their assigned role."}
                </p>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStatusModalMember(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={targetStatus === "suspended" ? "danger" : "default"}
                  disabled={isSubmittingStatus}
                >
                  {isSubmittingStatus
                    ? "Updating..."
                    : targetStatus === "suspended"
                    ? "Confirm Suspension"
                    : "Confirm Activation"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL: REMOVE MEMBER */}
      <Dialog open={Boolean(removeModalMember)} onOpenChange={(open) => !open && setRemoveModalMember(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Remove Team Member</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-3">
            {removeError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{removeError}</div>
            )}

            <p className="text-sm text-foreground">
              Are you sure you want to permanently remove{" "}
              <span className="font-semibold">{removeModalMember?.fullName}</span> from this organization?
            </p>

            <p className="text-xs text-muted-foreground">
              Their active membership will be terminated immediately. Assigned leads and tasks will remain intact and can be reassigned by a manager or administrator.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoveModalMember(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isSubmittingRemove}
              onClick={handleConfirmRemoveMember}
            >
              {isSubmittingRemove ? "Removing..." : "Confirm Removal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: REVOKE INVITATION */}
      <Dialog open={Boolean(revokeModalInv)} onOpenChange={(open) => !open && setRevokeModalInv(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Revoke Invitation</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-3">
            {revokeError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{revokeError}</div>
            )}

            <p className="text-sm text-foreground">
              Revoke invitation for <span className="font-semibold">{revokeModalInv?.email}</span>?
            </p>
            <p className="text-xs text-muted-foreground">
              The invitation token will be immediately invalidated and cannot be used to join.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRevokeModalInv(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isSubmittingRevoke}
              onClick={handleConfirmRevokeInvite}
            >
              {isSubmittingRevoke ? "Revoking..." : "Confirm Revoke"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
