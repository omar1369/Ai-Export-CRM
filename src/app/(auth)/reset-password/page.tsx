import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";

export const metadata = constructMetadata({
  title: "Set New Password",
  description: "Update your secure workspace password for AI Export CRM.",
  path: "/reset-password",
  noIndex: true,
});

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block mb-6">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <ResetPasswordForm />
      </div>
    </div>
  );
}
