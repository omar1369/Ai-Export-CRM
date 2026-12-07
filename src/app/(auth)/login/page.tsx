import * as React from "react";
import { Suspense } from "react";
import { constructMetadata } from "@/lib/metadata";
import { AuthBentoShell } from "@/components/auth/auth-bento-shell";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = constructMetadata({
  title: "Workspace Sign In",
  description:
    "Secure multi-tenant workspace login for Dex AI team members.",
  path: "/login",
});

function LoginLoadingFallback() {
  return (
    <div className="space-y-4 py-4">
      <Skeleton className="h-7 w-40 mx-auto" />
      <Skeleton className="h-4 w-56 mx-auto" />
      <div className="space-y-3 pt-4">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthBentoShell
      mode="login"
      showAuthTabs
      headline="Trade Operations, Unified."
    >
      <Suspense fallback={<LoginLoadingFallback />}>
        <LoginForm />
      </Suspense>
    </AuthBentoShell>
  );
}
