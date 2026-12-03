import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { ForbiddenError, UnauthorizedError, requireAuth } from "@/lib/auth/authorization";
import {
  getPlatformSiteContent,
  isPlatformAdminEmail,
  updatePlatformSiteContent,
} from "@/lib/services/platform-content";
import { PlatformContentKey } from "@/lib/validation/platform-content";

function parseKey(raw: string | null): PlatformContentKey | null {
  if (raw === "pricing" || raw === "privacy" || raw === "terms") {
    return raw;
  }
  return null;
}

export async function GET(req: NextRequest) {
  const key = parseKey(req.nextUrl.searchParams.get("key"));
  if (!key) {
    return NextResponse.json(
      { error: "Invalid content key. Expected pricing, privacy, or terms." },
      { status: 400 }
    );
  }

  const data =
    key === "pricing"
      ? await getPlatformSiteContent("pricing")
      : await getPlatformSiteContent(key);

  return NextResponse.json({ data });
}

export async function PUT(req: NextRequest) {
  try {
    const authContext = await requireAuth();
    if (!isPlatformAdminEmail(authContext.email)) {
      return NextResponse.json(
        {
          error:
            "Forbidden. Only Platform Owner Administrators configured in PLATFORM_ADMIN_EMAILS may edit public marketing content.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const key = parseKey(body?.key || null);
    if (!key) {
      return NextResponse.json(
        { error: "Invalid content key. Expected pricing, privacy, or terms." },
        { status: 400 }
      );
    }

    const updated = await updatePlatformSiteContent(authContext.email, key, body.content);
    return NextResponse.json({ data: updated });
  } catch (err: unknown) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: err.issues },
        { status: 400 }
      );
    }
    const message = err instanceof Error ? err.message : "Failed to save site content";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
