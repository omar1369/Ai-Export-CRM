import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/app";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const isRelative = next.startsWith("/") && !next.startsWith("//");
      const targetUrl = isRelative ? `${origin}${next}` : `${origin}/app`;
      return NextResponse.redirect(targetUrl);
    }
  }

  // Redirect to error page or login with error query param
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
