import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { AuthBentoShell } from "@/components/auth/auth-bento-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { Button } from "@/components/ui/button";
import { ShieldAlert, ArrowRight, ArrowLeft } from "lucide-react";

export const metadata = constructMetadata({
  title: "Register Organization Workspace",
  description:
    "Register a dedicated, secure multi-tenant CRM workspace for your export sales team.",
  path: "/register",
});

export default function RegisterPage() {
  const isPublicRegistrationEnabled =
    process.env.ENABLE_PUBLIC_REGISTRATION !== "false";

  return (
    <AuthBentoShell
      mode="register"
      showAuthTabs={isPublicRegistrationEnabled}
      headline="Built for High-Trust Export Teams."
    >
      {isPublicRegistrationEnabled ? (
        <RegisterForm />
      ) : (
        <div className="space-y-5 text-center py-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-text-primary">
              Invitation-Only Onboarding
            </h1>
            <p className="text-sm text-text-secondary">
              Self-service workspace registration is currently gated for pilot onboarding and enterprise deployments.
            </p>
          </div>
          <p className="text-xs text-text-secondary leading-relaxed">
            To provision a dedicated tenant workspace with custom Incoterms, ports, and team permissions, speak directly with our export solutions engineering desk.
          </p>
          <div className="space-y-2 pt-2">
            <Link href="/contact" className="w-full block">
              <Button variant="default" className="w-full">
                Request Workspace Onboarding
                <ArrowRight className="ms-2 h-4 w-4 rtl:rotate-180" />
              </Button>
            </Link>
            <Link href="/login" className="w-full block">
              <Button variant="ghost" className="w-full">
                <ArrowLeft className="me-2 h-4 w-4 rtl:rotate-180" />
                Back to Sign In
              </Button>
            </Link>
          </div>
        </div>
      )}
    </AuthBentoShell>
  );
}
