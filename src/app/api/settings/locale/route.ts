import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { LOCALE_COOKIE_NAME, getTextDirection } from "@/lib/i18n";

const SetLocaleSchema = z.object({
  locale: z.enum(["en", "ar"]),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SetLocaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid locale. Supported values: en, ar." },
        { status: 400 }
      );
    }

    const { locale } = parsed.data;
    const authContext = await getAuthContext();
    if (authContext) {
      const supabase = await createClient();
      await supabase
        .from("profiles")
        .update({
          locale,
          updated_at: new Date().toISOString(),
        })
        .eq("id", authContext.userId);
    }

    const response = NextResponse.json({
      data: {
        locale,
        dir: getTextDirection(locale),
      },
    });

    response.cookies.set(LOCALE_COOKIE_NAME, locale, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update locale";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
