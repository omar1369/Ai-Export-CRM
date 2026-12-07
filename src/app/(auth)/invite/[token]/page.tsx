import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { getInvitationByToken } from "@/lib/services/invitation";
import { getAuthContext, getRoleDisplayLabel } from "@/lib/auth/authorization";
import { AuthBentoShell } from "@/components/auth/auth-bento-shell";
import { AcceptInviteAction } from "@/components/auth/accept-invite-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserCheck, ShieldAlert, ArrowLeft, Building2, Calendar, Mail } from "lucide-react";

export const metadata = constructMetadata({
  title: "Accept Workspace Invitation",
  description: "Join your team's Dex AI workspace.",
  path: "/invite",
  noIndex: true,
});

interface InvitePageProps {
  params: Promise<{
    token: string;
  }>;
}

export default async function InviteAcceptancePage({ params }: InvitePageProps) {
  const { token } = await params;
  const validation = await getInvitationByToken(token);
  const authContext = await getAuthContext();

  if (!validation.valid || !validation.invitation) {
    let reasonMessage = "This invitation token is invalid or has already been used.";
    if (validation.reason === "EXPIRED") {
      reasonMessage =
        "This invitation has expired. Invitations are valid for 7 days from issuance.";
    } else if (validation.reason === "REVOKED") {
      reasonMessage = "This invitation was revoked by an organization administrator.";
    } else if (validation.reason === "ALREADY_ACCEPTED") {
      reasonMessage = "This invitation has already been accepted and cannot be reused.";
    }

    return (
      <AuthBentoShell mode="invite" headline="Join Your Export Team.">
        <div className="text-center space-y-4 py-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-text-primary">
              Invitation Unavailable
            </h1>
            <p className="text-sm text-text-secondary">{reasonMessage}</p>
          </div>
          <p className="text-xs text-text-muted">
            Please ask your workspace administrator to issue a new invitation link.
          </p>
          <div className="pt-4 border-t border-border flex flex-col gap-2">
            <Link href="/login" className="w-full block">
              <Button variant="default" className="w-full">
                Sign In to Existing Account
              </Button>
            </Link>
            <Link href="/" className="w-full block">
              <Button variant="ghost" className="w-full">
                <ArrowLeft className="me-2 h-4 w-4 rtl:rotate-180" />
                Return to Home
              </Button>
            </Link>
          </div>
        </div>
      </AuthBentoShell>
    );
  }

  const { organization_name, email, role, expires_at } = validation.invitation;
  const formattedExpiry = new Date(expires_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const roleLabel = getRoleDisplayLabel(role);

  return (
    <AuthBentoShell mode="invite" headline="Join Your Team's Trade Desk.">
      <div className="space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <Badge variant="outline">{roleLabel}</Badge>
          </div>
          <h1 className="text-2xl font-bold text-text-primary">
            Workspace Invitation
          </h1>
          <p className="text-sm text-text-secondary">
            You have been invited to join{" "}
            <strong className="text-text-primary">{organization_name}</strong>.
          </p>
        </div>

        <div className="rounded-control border border-border bg-surface-subtle p-4 space-y-2.5 text-xs text-text-secondary">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary shrink-0" />
            <span>
              Workspace:{" "}
              <strong className="text-text-primary">{organization_name}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary shrink-0" />
            <span>
              Invited Email: <strong className="text-text-primary">{email}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-text-muted shrink-0" />
            <span className="text-text-muted">Valid until: {formattedExpiry}</span>
          </div>
        </div>

        <AcceptInviteAction
          token={token}
          isLoggedIn={Boolean(authContext)}
          userEmail={authContext?.email}
          invitedEmail={email}
        />

        <p className="pt-3 border-t border-border text-center text-[11px] text-text-muted">
          Strict tenant isolation enforced under PostgreSQL Row-Level Security.
        </p>
      </div>
    </AuthBentoShell>
  );
}
