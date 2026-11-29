import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";

export const metadata = constructMetadata({
  title: "Forgot Password",
  description: "Request a secure password recovery link for your AI Export CRM account.",
  path: "/forgot-password",
});

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block mb-6">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
