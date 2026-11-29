"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { AlertCircle, ArrowRight, Loader2, Building2 } from "lucide-react";

export function RegisterForm() {
  const router = useRouter();

  const [formData, setFormData] = React.useState({
    organization_name: "",
    full_name: "",
    email: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = React.useState<{ [key: string]: string }>({});
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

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

      // Success: redirect directly to workspace dashboard
      router.push("/app");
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
          <Building2 className="h-6 w-6" />
        </div>
        <CardTitle className="font-serif text-2xl text-text-primary">
          Create an Organization Workspace
        </CardTitle>
        <CardDescription className="text-text-secondary text-sm">
          Register your export entity. You will be assigned as the primary workspace administrator.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {errorMessage && (
          <Alert variant="danger" className="mb-5">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Registration Attention</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="organization_name"
            label="Organization / Company Name"
            required
            error={fieldErrors.organization_name}
          >
            <Input
              name="organization_name"
              placeholder="e.g. Nile Valley Agri Exports"
              value={formData.organization_name}
              onChange={handleChange}
              error={Boolean(fieldErrors.organization_name)}
              autoComplete="organization"
              disabled={isLoading}
            />
          </FormField>

          <FormField
            id="full_name"
            label="Administrator Full Name"
            required
            error={fieldErrors.full_name}
          >
            <Input
              name="full_name"
              placeholder="e.g. Tariq Mansour"
              value={formData.full_name}
              onChange={handleChange}
              error={Boolean(fieldErrors.full_name)}
              autoComplete="name"
              disabled={isLoading}
            />
          </FormField>

          <FormField
            id="email"
            label="Work Email"
            required
            error={fieldErrors.email}
            description="Used for your administrator login and system notifications."
          >
            <Input
              type="email"
              name="email"
              placeholder="tariq@exportco.com"
              value={formData.email}
              onChange={handleChange}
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
            description="Minimum 8 characters with at least 1 uppercase letter, 1 lowercase letter, and 1 number."
          >
            <Input
              type="password"
              name="password"
              placeholder="••••••••••••"
              value={formData.password}
              onChange={handleChange}
              error={Boolean(fieldErrors.password)}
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
                Creating Workspace...
              </>
            ) : (
              <>
                Create Workspace
                <ArrowRight className="ms-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col gap-2 border-t border-border pt-4 text-center text-xs text-text-secondary">
        <p>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:text-primary-hover underline underline-offset-2"
          >
            Sign In
          </Link>
        </p>
        <p className="text-text-muted">
          By creating a workspace, you agree to our Terms of Service and Privacy Policy.
        </p>
      </CardFooter>
    </Card>
  );
}
