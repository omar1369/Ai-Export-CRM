import { NextRequest, NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation/auth";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_ORG_COOKIE } from "@/lib/auth/authorization";
import { ZodError } from "zod";

// Sliding window login rate limiter by IP
const loginRateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 10;

function isLoginRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = loginRateLimitMap.get(ip) || [];
  const valid = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  if (valid.length >= MAX_ATTEMPTS) {
    loginRateLimitMap.set(ip, valid);
    return true;
  }

  valid.push(now);
  loginRateLimitMap.set(ip, valid);
  return false;
}

export async function POST(req: NextRequest) {
  const traceId = `auth_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";

    if (isLoginRateLimited(ip)) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many sign-in attempts. Please wait a few minutes before trying again.",
            trace_id: traceId,
          },
        },
        { status: 429, headers: { "Retry-After": "600" } }
      );
    }

    const body = await req.json();
    const validated = loginSchema.parse(body);

    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: validated.email,
      password: validated.password,
    });

    if (authError || !authData.user) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password. Please verify your credentials and try again.",
            trace_id: traceId,
          },
        },
        { status: 401 }
      );
    }

    const userId = authData.user.id;

    // Fetch active memberships to set primary organization
    const { data: memberships } = await supabase
      .from("memberships")
      .select(
        `
        role,
        status,
        organizations (
          id,
          name,
          slug
        )
      `
      )
      .eq("user_id", userId)
      .eq("status", "active");

    interface MemberRow {
      role: string;
      status: string;
      organizations: { id: string; name: string; slug: string } | null;
    }

    const typedMemberships = (memberships as unknown as MemberRow[]) || [];
    const primaryOrg = typedMemberships[0];

    const response = NextResponse.json({
      data: {
        success: true,
        user: {
          id: userId,
          email: authData.user.email,
        },
        organization: primaryOrg?.organizations
          ? {
              id: primaryOrg.organizations.id,
              name: primaryOrg.organizations.name,
              slug: primaryOrg.organizations.slug,
              role: primaryOrg.role,
            }
          : null,
      },
      meta: { trace_id: traceId },
    });

    if (primaryOrg?.organizations) {
      response.cookies.set(ACTIVE_ORG_COOKIE, primaryOrg.organizations.id, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Please enter a valid email and password.",
            trace_id: traceId,
            details: error.issues.map((i) => ({
              field: i.path.join("."),
              issue: i.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    console.error(`[Login API] Error ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred during sign-in. Please try again.",
          trace_id: traceId,
        },
      },
      { status: 500 }
    );
  }
}
