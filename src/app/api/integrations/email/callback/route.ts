import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { exchangeGmailCodeForTokens } from "@/lib/integrations/inbox-providers";
import { saveConnectedMailboxTokens } from "@/lib/services/integrations";

export async function GET(req: NextRequest) {
  const settingsUrl = new URL("/app/settings", req.url);
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const errorParam = searchParams.get("error");

    if (errorParam || !code) {
      settingsUrl.searchParams.set("oauthError", errorParam || "missing_code");
      return NextResponse.redirect(settingsUrl);
    }

    const cookieStore = await cookies();
    const expectedState = cookieStore.get("dex_oauth_state")?.value;
    if (!expectedState || !state || expectedState !== state) {
      settingsUrl.searchParams.set("oauthError", "invalid_state");
      return NextResponse.redirect(settingsUrl);
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;
    const redirectUri = `${origin.replace(/\/$/, "")}/api/integrations/email/callback`;

    const tokens = await exchangeGmailCodeForTokens({ code, redirectUri });
    await saveConnectedMailboxTokens({
      orgId: authContext.organization.id,
      userId: authContext.userId,
      provider: "gmail",
      accountEmail: tokens.accountEmail,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
    });

    settingsUrl.searchParams.set("connected", "1");
    const response = NextResponse.redirect(settingsUrl);
    response.cookies.delete("dex_oauth_state");
    return response;
  } catch {
    settingsUrl.searchParams.set("oauthError", "callback_failed");
    return NextResponse.redirect(settingsUrl);
  }
}
