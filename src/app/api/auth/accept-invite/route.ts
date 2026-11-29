import { NextRequest, NextResponse } from "next/server";
import { acceptInviteSchema } from "@/lib/validation/auth";
import { requireAuth, ACTIVE_ORG_COOKIE } from "@/lib/auth/authorization";
import { acceptInvitation } from "@/lib/services/invitation";
import { ZodError } from "zod";

export async function POST(req: NextRequest) {
  const traceId = `acc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    const authContext = await requireAuth();
    const body = await req.json();
    const validated = acceptInviteSchema.parse(body);

    const result = await acceptInvitation({
      rawToken: validated.token,
      userId: authContext.userId,
    });

    const response = NextResponse.json({
      data: {
        success: true,
        organization_id: result.organizationId,
        role: result.role,
        message: "Invitation accepted. You are now a member of this workspace.",
      },
      meta: { trace_id: traceId },
    });

    // Set new active organization cookie
    response.cookies.set(ACTIVE_ORG_COOKIE, result.organizationId, {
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
            message: "Invalid invitation token provided.",
            trace_id: traceId,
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
            message: "You must be signed in to accept an invitation.",
            trace_id: traceId,
          },
        },
        { status: 401 }
      );
    }

    console.error(`[Accept Invite API] Error ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INVITATION_FAILED",
          message: err.message || "Failed to accept invitation.",
          trace_id: traceId,
        },
      },
      { status: 400 }
    );
  }
}
