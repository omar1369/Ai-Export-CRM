import { NextRequest, NextResponse } from "next/server";
import { inviteMemberSchema } from "@/lib/validation/auth";
import { requireOrgAdmin } from "@/lib/auth/authorization";
import { createInvitation } from "@/lib/services/invitation";
import { ZodError } from "zod";

export async function POST(req: NextRequest) {
  const traceId = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    // 1. Verify caller has Admin role in active organization
    const authContext = await requireOrgAdmin();

    // 2. Validate payload
    const body = await req.json();
    const validated = inviteMemberSchema.parse(body);

    // 3. Issue cryptographically hashed invitation
    const invitation = await createInvitation({
      organizationId: authContext.organization.id,
      email: validated.email,
      role: validated.role,
      invitedByUserId: authContext.userId,
    });

    return NextResponse.json({
      data: {
        success: true,
        invitation_id: invitation.invitationId,
        email: validated.email,
        role: validated.role,
        invite_url: invitation.inviteUrl,
        expires_at: invitation.expiresAt,
        message: `Invitation successfully created for ${validated.email}.`,
      },
      meta: { trace_id: traceId },
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid invitation data provided.",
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
            message: "You must be signed in to issue invitations.",
            trace_id: traceId,
          },
        },
        { status: 401 }
      );
    }

    if (err.name === "ForbiddenError") {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "Only organization administrators can invite new members.",
            trace_id: traceId,
          },
        },
        { status: 403 }
      );
    }

    console.error(`[Invite API] Error ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: err.message || "Failed to create invitation.",
          trace_id: traceId,
        },
      },
      { status: 500 }
    );
  }
}
