import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { RegisterForm } from "@/components/auth/register-form";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowRight, ArrowLeft } from "lucide-react";

export const metadata = constructMetadata({
  title: "Register Organization Workspace",
  description:
    "Register a dedicated, secure multi-tenant CRM workspace for your export sales team.",
  path: "/register",
});

export default function RegisterPage() {
  const isPublicRegistrationEnabled = process.env.ENABLE_PUBLIC_REGISTRATION !== "false";

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block mb-6">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        {isPublicRegistrationEnabled ? (
          <RegisterForm />
        ) : (
          <Card className="border-border bg-surface shadow-subtle">
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <CardTitle className="font-serif text-2xl text-text-primary">
                Invitation-Only Onboarding
              </CardTitle>
              <CardDescription className="text-text-secondary text-sm">
                Self-service workspace registration is currently gated for pilot onboarding and enterprise deployments.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-text-secondary">
              <p>
                To provision a dedicated tenant workspace with custom Incoterms, ports, and team permissions, speak directly with our export solutions engineering desk.
              </p>
              <div className="space-y-2 pt-2">
                <Link href="/contact" className="w-full block">
                  <Button variant="default" className="w-full">
                    Request Workspace Onboarding
                    <ArrowRight className="ms-2 h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/login" className="w-full block">
                  <Button variant="ghost" className="w-full">
                    <ArrowLeft className="me-2 h-4 w-4" />
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
