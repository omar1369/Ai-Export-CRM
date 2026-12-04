import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  getUserProfileAndPreferences,
  updateUserProfileAndPreferences,
} from "@/lib/services/settings";
import { UpdateProfilePreferencesSchema } from "@/lib/validation/settings";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await getUserProfileAndPreferences(
      authContext.userId,
      authContext.email
    );

    return NextResponse.json({ data: { profile } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch profile settings";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = UpdateProfilePreferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const updated = await updateUserProfileAndPreferences(
      authContext.userId,
      parsed.data
    );

    const response = NextResponse.json({ data: { profile: updated } });
    if (parsed.data.locale) {
      response.cookies.set(LOCALE_COOKIE_NAME, parsed.data.locale, {
        path: "/",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update profile settings";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
