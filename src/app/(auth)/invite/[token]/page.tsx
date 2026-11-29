import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { getInvitationByToken } from "@/lib/services/invitation";
import { getAuthContext } from "@/lib/auth/authorization";
import { AcceptInviteAction } from "@/components/auth/accept-invite-action";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserCheck, ShieldAlert, ArrowLeft, Building2, Calendar, Mail } from "lucide-react";

export const metadata = constructMetadata({
  title: "Accept Workspace Invitation",
  description: "Join your team's AI Export CRM workspace.",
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
      reasonMessage = "This invitation has expired. Invitations are valid for 7 days from issuance.";
    } else if (validation.reason === "REVOKED") {
      reasonMessage = "This invitation was revoked by an organization administrator.";
    } else if (validation.reason === "ALREADY_ACCEPTED") {
      reasonMessage = "This invitation has already been accepted and cannot be reused.";
    }

    return (
      <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <Link href="/" className="inline-block mb-6">
            <BrandPlaceholder />
          </Link>
        </div>

        <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
          <Card className="border-border bg-surface shadow-subtle text-center p-6 sm:p-8">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <CardTitle className="font-serif text-2xl text-text-primary">
              Invitation Unavailable
            </CardTitle>
            <CardDescription className="mt-2 text-sm text-text-secondary">
              {reasonMessage}
            </CardDescription>
            <p className="mt-4 text-xs text-text-muted">
              Please ask your workspace administrator to issue a new invitation link.
            </p>
            <div className="mt-6 pt-4 border-t border-border flex flex-col gap-2">
              <Link href="/login" className="w-full block">
                <Button variant="default" className="w-full">
                  Sign In to Existing Account
                </Button>
              </Link>
              <Link href="/" className="w-full block">
                <Button variant="ghost" className="w-full">
                  <ArrowLeft className="me-2 h-4 w-4" />
                  Return to Home
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const { organization_name, email, role, expires_at } = validation.invitation;
  const formattedExpiry = new Date(expires_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const roleLabel =
    role === "admin"
      ? "Administrator"
      : role === "manager"
      ? "Trade Manager"
      : "Export Representative";

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block mb-6">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Card className="border-border bg-surface shadow-subtle">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserCheck className="h-6 w-6" />
            </div>
            <div className="inline-flex items-center justify-center gap-1.5 mb-1">
              <Badge variant="outline">{roleLabel}</Badge>
            </div>
            <CardTitle className="font-serif text-2xl text-text-primary">
              Workspace Invitation
            </CardTitle>
            <CardDescription className="text-text-secondary text-sm">
              You have been invited to join <strong className="text-text-primary">{organization_name}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-control border border-border bg-canvas p-4 space-y-2.5 text-xs text-text-secondary">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary shrink-0" />
                <span>
                  Workspace: <strong className="text-text-primary">{organization_name}</strong>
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
          </CardContent>
          <CardFooter className="flex justify-center border-t border-border pt-4 text-xs text-text-muted">
            Strict tenant isolation enforced under PostgreSQL Row-Level Security.
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
