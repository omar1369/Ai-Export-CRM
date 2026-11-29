import { NextRequest, NextResponse } from "next/server";
import { switchOrgSchema } from "@/lib/validation/auth";
import { requireAuth, ACTIVE_ORG_COOKIE } from "@/lib/auth/authorization";
import { switchActiveOrganization } from "@/lib/services/organization";
import { ZodError } from "zod";

export async function POST(req: NextRequest) {
  const traceId = `sw_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    const authContext = await requireAuth();
    const body = await req.json();
    const validated = switchOrgSchema.parse(body);

    const success = await switchActiveOrganization(
      validated.organization_id,
      authContext.userId
    );

    if (!success) {
      return NextResponse.json(
        {
          error: {
            code: "ORGANIZATION_SWITCH_DENIED",
            message: "You do not have an active membership in the selected organization.",
            trace_id: traceId,
          },
        },
        { status: 403 }
      );
    }

    const response = NextResponse.json({
      data: {
        success: true,
        active_organization_id: validated.organization_id,
        message: "Active organization switched successfully.",
      },
      meta: { trace_id: traceId },
    });

    response.cookies.set(ACTIVE_ORG_COOKIE, validated.organization_id, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid organization ID provided.",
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

    const err = error as Error;
    if (err.name === "UnauthorizedError") {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required to switch organizations.",
            trace_id: traceId,
          },
        },
        { status: 401 }
      );
    }

    console.error(`[Switch Org API] Error ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to switch active organization.",
          trace_id: traceId,
        },
      },
      { status: 500 }
    );
  }
}
