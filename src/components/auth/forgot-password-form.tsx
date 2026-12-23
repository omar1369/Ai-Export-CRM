"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Card, CardHeader, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { AlertCircle, CheckCircle2, ArrowLeft, Loader2, KeyRound } from "lucide-react";

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldError(null);

    if (!email.trim()) {
      setFieldError("Please enter your work email address.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 400 && result.error?.details) {
          setFieldError(result.error.details[0]?.issue || "Invalid email");
        } else {
          setErrorMessage(result.error?.message || "Failed to process request.");
        }
        return;
      }

      setIsSubmitted(true);
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSubmitted) {
    return (
      <Card className="border-0 bg-transparent shadow-none text-center p-6 sm:p-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Check Your Work Email
        </h1>
        <CardDescription className="mt-2 text-sm text-text-secondary max-w-sm mx-auto">
          If an account exists for <span className="font-semibold text-text-primary">{email}</span>, we have dispatched a secure password reset link.
        </CardDescription>
        <p className="mt-4 text-xs text-text-muted">
          Please check your inbox and spam folder. Reset links expire within 1 hour.
        </p>
        <div className="mt-6 pt-4 border-t border-border">
          <Link href="/login" className="w-full block">
            <Button variant="secondary" className="w-full">
              <ArrowLeft className="me-2 h-4 w-4" />
              Return to Sign In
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
          <KeyRound className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Reset Your Password
        </h1>
        <CardDescription className="text-text-secondary text-sm">
          Enter your registered work email and we will dispatch a secure recovery link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {errorMessage && (
          <Alert variant="danger" className="mb-5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Reset Request Attention</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="email"
            label="Work Email"
            required
            error={fieldError || undefined}
          >
            <Input
              type="email"
              name="email"
              placeholder="rep@exportco.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setFieldError(null);
              }}
              error={Boolean(fieldError)}
              autoComplete="email"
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
                Dispatching Link...
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex justify-center border-t border-border pt-4 text-xs text-text-secondary">
        <Link
          href="/login"
          className="inline-flex items-center text-primary hover:text-primary-hover font-medium underline underline-offset-2"
        >
          <ArrowLeft className="me-1.5 h-3.5 w-3.5" />
          Back to Sign In
        </Link>
      </CardFooter>
    </Card>
  );
}
