import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") || "/app";

  if (token_hash && type) {
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error) {
      const isRelative = next.startsWith("/") && !next.startsWith("//");
      const targetUrl = isRelative ? new URL(next, request.url) : new URL("/app", request.url);
      return NextResponse.redirect(targetUrl);
    }
  }

  // Redirect to login with confirmation error
  return NextResponse.redirect(new URL("/login?error=email_confirmation_failed", request.url));
}
