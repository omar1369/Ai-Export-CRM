import * as React from "react";
import { constructMetadata } from "@/lib/metadata";
import { AuthBentoShell } from "@/components/auth/auth-bento-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata = constructMetadata({
  title: "Forgot Password",
  description: "Request a secure password recovery link for your Dex AI account.",
  path: "/forgot-password",
});

export default function ForgotPasswordPage() {
  return (
    <AuthBentoShell
      mode="recovery"
      headline="Recover Workspace Access."
    >
      <ForgotPasswordForm />
    </AuthBentoShell>
  );
}
