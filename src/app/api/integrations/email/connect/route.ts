import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getTenantIntegrationsOverview } from "@/lib/services/integrations";
import {
  buildGmailOAuthUrl,
  getEmailOAuthReadiness,
} from "@/lib/integrations/inbox-providers";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const overview = await getTenantIntegrationsOverview(
      authContext.organization.id,
      authContext.userId
    );
    const provider = overview.activeProvider;
    const readiness = getEmailOAuthReadiness(provider);

    if (!readiness.isConfigured) {
      const settingsUrl = new URL("/app/settings", req.url);
      settingsUrl.searchParams.set("oauthError", "missing_credentials");
      settingsUrl.searchParams.set("provider", provider);
      return NextResponse.redirect(settingsUrl);
    }

    if (provider !== "gmail") {
      const settingsUrl = new URL("/app/settings", req.url);
      settingsUrl.searchParams.set("oauthError", "outlook_requires_tenant_app");
      return NextResponse.redirect(settingsUrl);
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;
    const redirectUri = `${origin.replace(/\/$/, "")}/api/integrations/email/callback`;
    const state = crypto.randomBytes(24).toString("hex");
    const oauthUrl = buildGmailOAuthUrl({ redirectUri, state });

    const response = NextResponse.redirect(oauthUrl);
    response.cookies.set("dex_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "OAuth connect failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
