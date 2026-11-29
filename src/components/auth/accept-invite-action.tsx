"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2, ArrowRight, Loader2 } from "lucide-react";

interface AcceptInviteActionProps {
  token: string;
  isLoggedIn: boolean;
  userEmail?: string;
  invitedEmail: string;
}

export function AcceptInviteAction({
  token,
  isLoggedIn,
  userEmail,
  invitedEmail,
}: AcceptInviteActionProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const handleAccept = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/accept-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const result = await response.json();

      if (!response.ok) {
        setErrorMessage(result.error?.message || "Failed to accept invitation.");
        return;
      }

      setIsSuccess(true);
      setTimeout(() => {
        router.push("/app");
        router.refresh();
      }, 1000);
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="space-y-3 text-center py-2">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-text-primary">
          Invitation Accepted!
        </p>
        <p className="text-xs text-text-muted">
          Redirecting to your workspace...
        </p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="space-y-3 pt-2">
        <Link href={`/login?returnTo=/invite/${token}`} className="w-full block">
          <Button variant="default" className="w-full">
            Sign In to Accept Invitation
            <ArrowRight className="ms-2 h-4 w-4" />
          </Button>
        </Link>
        <Link
          href={`/register?returnTo=/invite/${token}&email=${encodeURIComponent(invitedEmail)}`}
          className="w-full block"
        >
          <Button variant="outline" className="w-full">
            Create an Account to Accept
          </Button>
        </Link>
      </div>
    );
  }

  const isEmailMismatch = userEmail && userEmail.toLowerCase() !== invitedEmail.toLowerCase();

  return (
    <div className="space-y-4 pt-2">
      {errorMessage && (
        <Alert variant="danger">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Acceptance Attention</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {isEmailMismatch && (
        <Alert variant="warning">
          <AlertTitle>Account Notice</AlertTitle>
          <AlertDescription>
            You are signed in as <strong className="text-text-primary">{userEmail}</strong>, but this invitation was sent to <strong className="text-text-primary">{invitedEmail}</strong>. Accepting will link this workspace to your active account.
          </AlertDescription>
        </Alert>
      )}

      <Button
        variant="default"
        size="lg"
        className="w-full"
        onClick={handleAccept}
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="me-2 h-4 w-4 animate-spin" />
            Joining Workspace...
          </>
        ) : (
          <>
            Accept Invitation & Join
            <ArrowRight className="ms-2 h-4 w-4" />
          </>
        )}
      </Button>
    </div>
  );
}
