import * as React from "react";
import { constructMetadata } from "@/lib/metadata";
import { AuthBentoShell } from "@/components/auth/auth-bento-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = constructMetadata({
  title: "Set New Password",
  description: "Update your secure workspace password for Dex AI.",
  path: "/reset-password",
  noIndex: true,
});

export default function ResetPasswordPage() {
  return (
    <AuthBentoShell
      mode="recovery"
      headline="Set a New Workspace Password."
    >
      <ResetPasswordForm />
    </AuthBentoShell>
  );
}
