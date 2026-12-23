"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { AlertCircle, CheckCircle2, ArrowRight, Loader2, Key } from "lucide-react";

export function ResetPasswordForm() {
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<{ [key: string]: string }>({});
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    // Client-side validation prevents unnecessary HTTP 400 calls on empty submit
    const nextErrors: { [key: string]: string } = {};
    if (!password) {
      nextErrors.password = "Password is required";
    } else if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters";
    }
    if (!confirmPassword) {
      nextErrors.confirm_password = "Please confirm your password";
    } else if (password && password !== confirmPassword) {
      nextErrors.confirm_password = "Passwords do not match";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirm_password: confirmPassword }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 400 && result.error?.details) {
          const mapped: { [key: string]: string } = {};
          result.error.details.forEach((err: { field: string; issue: string }) => {
            mapped[err.field] = err.issue;
          });
          setFieldErrors(mapped);
          setErrorMessage("Please correct the form errors.");
        } else {
          setErrorMessage(
            result.error?.message || "Failed to update password. Session may have expired."
          );
        }
        return;
      }

      setIsSuccess(true);
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <Card className="border-0 bg-transparent shadow-none text-center p-6 sm:p-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight text-text-primary">
          Password Updated
        </CardTitle>
        <CardDescription className="mt-2 text-sm text-text-secondary max-w-sm mx-auto">
          Your credentials have been updated securely. You may now proceed directly to your export workspace.
        </CardDescription>
        <div className="mt-6">
          <Link href="/app" className="w-full block">
            <Button variant="default" className="w-full">
              Enter Workspace
              <ArrowRight className="ms-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="border-0 bg-transparent shadow-none">
      <CardHeader className="text-center pb-4">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Key className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Set New Password
        </h1>
        <CardDescription className="text-text-secondary text-sm">
          Please enter and confirm your new secure password.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {errorMessage && (
          <Alert variant="danger" className="mb-5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Password Update Attention</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="password"
            label="New Password"
            required
            error={fieldErrors.password}
            description="Minimum 8 characters with at least 1 uppercase letter, 1 lowercase letter, and 1 number."
          >
            <Input
              type="password"
              name="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={Boolean(fieldErrors.password)}
              autoComplete="new-password"
              disabled={isLoading}
            />
          </FormField>

          <FormField
            id="confirm_password"
            label="Confirm New Password"
            required
            error={fieldErrors.confirm_password}
          >
            <Input
              type="password"
              name="confirm_password"
              placeholder="••••••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={Boolean(fieldErrors.confirm_password)}
              autoComplete="new-password"
              disabled={isLoading}
            />
          </FormField>

          <Button
            type="submit"
            variant="default"
            size="lg"
            className="w-full mt-2"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="me-2 h-4 w-4 animate-spin" />
                Updating Password...
              </>
            ) : (
              "Save New Password"
            )}
          </Button>
        </form>
        <div className="mt-5 pt-4 border-t border-border text-center">
          <Link
            href="/login"
            className="text-xs font-medium text-primary hover:text-primary-hover underline underline-offset-2"
          >
            Back to Sign In
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
