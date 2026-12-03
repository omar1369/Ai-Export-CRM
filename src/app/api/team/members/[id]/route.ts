import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import {
  updateMemberRole,
  updateMemberStatus,
  updateMemberPermissions,
  removeTeamMember,
} from "@/lib/services/team";
import {
  UpdateMemberRoleSchema,
  UpdateMemberStatusSchema,
  UpdateMemberPermissionsSchema,
} from "@/lib/validation/team";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id: membershipId } = await params;
    const body = await req.json();

    // Check if updating role or status
    if (body.role) {
      const parsed = UpdateMemberRoleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.format() },
          { status: 422 }
        );
      }

      const updated = await updateMemberRole(
        authContext.organization.id,
        authContext.userId,
        authContext.role,
        membershipId,
        parsed.data.role
      );
      return NextResponse.json({ data: { member: updated } });
    }

    if (body.status) {
      const parsed = UpdateMemberStatusSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.format() },
          { status: 422 }
        );
      }

      const updated = await updateMemberStatus(
        authContext.organization.id,
        authContext.userId,
        authContext.role,
        membershipId,
        parsed.data.status
      );
      return NextResponse.json({ data: { member: updated } });
    }

    if (body.permissions) {
      const parsed = UpdateMemberPermissionsSchema.safeParse(body.permissions);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.format() },
          { status: 422 }
        );
      }

      const updated = await updateMemberPermissions(
        authContext.organization.id,
        authContext.role,
        membershipId,
        parsed.data
      );
      return NextResponse.json({ data: { member: updated } });
    }

    return NextResponse.json(
      { error: "No valid role, permissions, or status update provided" },
      { status: 400 }
    );
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update member";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id: membershipId } = await params;
    await removeTeamMember(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      membershipId
    );

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to remove member";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
