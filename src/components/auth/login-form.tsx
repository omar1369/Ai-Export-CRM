"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { AlertCircle, ArrowRight, Loader2, Lock } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get("returnTo") || "/app";
  const returnTo = rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//") ? rawReturnTo : "/app";
  const urlError = searchParams.get("error");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<{ [key: string]: string }>({});
  const [errorMessage, setErrorMessage] = React.useState<string | null>(
    urlError === "auth_callback_failed"
      ? "Authentication session expired or failed. Please sign in again."
      : urlError === "email_confirmation_failed"
      ? "Email confirmation failed or link has expired."
      : null
  );
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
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
            result.error?.message || "Invalid email or password. Please try again."
          );
        }
        return;
      }

      // Success: redirect to target workspace
      router.push(returnTo);
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-border bg-surface shadow-subtle">
      <CardHeader className="text-center pb-4">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="h-6 w-6" />
        </div>
        <CardTitle className="font-serif text-2xl text-text-primary">
          Sign In to Your Workspace
        </CardTitle>
        <CardDescription className="text-text-secondary text-sm">
          Enter your export team credentials to access your organization workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {errorMessage && (
          <Alert variant="danger" className="mb-5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Sign In Attention</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="email"
            label="Work Email"
            required
            error={fieldErrors.email}
          >
            <Input
              type="email"
              name="email"
              placeholder="rep@exportcompany.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={Boolean(fieldErrors.email)}
              autoComplete="email"
              disabled={isLoading}
            />
          </FormField>

          <FormField
            id="password"
            label="Password"
            required
            error={fieldErrors.password}
          >
            <Input
              type="password"
              name="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={Boolean(fieldErrors.password)}
              autoComplete="current-password"
              disabled={isLoading}
            />
          </FormField>

          <div className="flex items-center justify-between text-xs pt-1">
            <Link
              href="/forgot-password"
              className="text-primary hover:text-primary-hover underline underline-offset-2"
            >
              Forgot password?
            </Link>
          </div>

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
                Signing In...
              </>
            ) : (
              <>
                Sign In
                <ArrowRight className="ms-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2 border-t border-border pt-4 text-center text-xs text-text-secondary">
        <p>
          Need to create a new organization?{" "}
          <Link
            href="/register"
            className="font-semibold text-primary hover:text-primary-hover underline underline-offset-2"
          >
            Register Workspace
          </Link>
        </p>
        <p className="text-text-muted">
          All workspace data is strictly isolated under PostgreSQL Row-Level Security.
        </p>
      </CardFooter>
    </Card>
  );
}
