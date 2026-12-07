"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

function getPasswordStrength(pw: string): number {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  return score;
}

export function RegisterForm() {
  const router = useRouter();

  const [formData, setFormData] = React.useState({
    organization_name: "",
    full_name: "",
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{ [key: string]: string }>({});
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  const passwordScore = getPasswordStrength(formData.password);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 400 && result.error?.details) {
          const mapped: { [key: string]: string } = {};
          result.error.details.forEach((err: { field: string; issue: string }) => {
            mapped[err.field] = err.issue;
          });
          setFieldErrors(mapped);
          setErrorMessage("Please correct the highlighted form errors.");
        } else {
          setErrorMessage(
            result.error?.message || "Registration failed. Please try again."
          );
        }
        return;
      }

      router.push("/app");
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Create your workspace
        </h1>
        <p className="text-sm text-text-secondary">
          You&apos;ll start as the primary Workspace Administrator.
        </p>
      </div>

      {errorMessage && (
        <Alert variant="danger">
          <AlertTitle>Registration Attention</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <FormField
          id="organization_name"
          label="Company / Organization Name"
          required
          error={fieldErrors.organization_name}
        >
          <Input
            name="organization_name"
            placeholder="e.g. Mediterranean Agri Exports"
            value={formData.organization_name}
            onChange={handleChange}
            error={Boolean(fieldErrors.organization_name)}
            autoComplete="organization"
            disabled={isLoading}
            className="bg-surface-subtle focus:bg-surface"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField
            id="full_name"
            label="Your Full Name"
            required
            error={fieldErrors.full_name}
          >
            <Input
              name="full_name"
              placeholder="e.g. Omar Hassan"
              value={formData.full_name}
              onChange={handleChange}
              error={Boolean(fieldErrors.full_name)}
              autoComplete="name"
              disabled={isLoading}
              className="bg-surface-subtle focus:bg-surface"
            />
          </FormField>

          <FormField
            id="email"
            label="Work Email"
            required
            error={fieldErrors.email}
          >
            <Input
              type="email"
              name="email"
              placeholder="omar@company.com"
              value={formData.email}
              onChange={handleChange}
              error={Boolean(fieldErrors.email)}
              autoComplete="email"
              disabled={isLoading}
              className="bg-surface-subtle focus:bg-surface"
            />
          </FormField>
        </div>

        <FormField
          id="password"
          label="Password"
          required
          error={fieldErrors.password}
          description="Min 8 chars with uppercase, lowercase, and a number."
        >
          <div className="space-y-2">
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="••••••••••••"
                value={formData.password}
                onChange={handleChange}
                error={Boolean(fieldErrors.password)}
                autoComplete="new-password"
                disabled={isLoading}
                className="pe-10 bg-surface-subtle focus:bg-surface"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 inset-inline-end-0 flex items-center px-3 text-text-muted hover:text-text-primary transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {/* Slim 4-bar strength indicator */}
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className={cn(
                    "h-1 rounded-pill transition-colors",
                    passwordScore >= level ? "bg-primary" : "bg-border"
                  )}
                />
              ))}
            </div>
          </div>
        </FormField>

        <Button
          type="submit"
          variant="default"
          size="lg"
          className="w-full mt-2 font-semibold"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="me-2 h-4 w-4 animate-spin" />
              Creating Workspace...
            </>
          ) : (
            <>
              Launch Workspace
              <ArrowRight className="ms-2 h-4 w-4 rtl:rotate-180" />
            </>
          )}
        </Button>
      </form>

      <div className="pt-3 border-t border-border text-center text-[11px] text-text-muted">
        By creating a workspace, you agree to our{" "}
        <Link href="/terms" className="underline hover:text-text-primary">
          Terms
        </Link>{" "}
        &amp;{" "}
        <Link href="/privacy" className="underline hover:text-text-primary">
          Privacy Policy
        </Link>
        .
      </div>
    </div>
  );
}
