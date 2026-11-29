import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { LoginForm } from "@/components/auth/login-form";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = constructMetadata({
  title: "Workspace Sign In",
  description:
    "Secure multi-tenant workspace login for AI Export CRM team members.",
  path: "/login",
});

function LoginLoadingFallback() {
  return (
    <Card className="border-border bg-surface p-8 space-y-4">
      <Skeleton className="h-10 w-10 mx-auto rounded-full" />
      <Skeleton className="h-6 w-48 mx-auto" />
      <Skeleton className="h-4 w-64 mx-auto" />
      <div className="space-y-4 pt-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block mb-6">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Suspense fallback={<LoginLoadingFallback />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
