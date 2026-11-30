import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import {
  getOrganizationSettings,
  updateOrganizationSettings,
} from "@/lib/services/settings";
import { UpdateOrganizationSettingsSchema } from "@/lib/validation/settings";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const settings = await getOrganizationSettings(authContext.organization.id);
    return NextResponse.json({ data: { settings } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch organization settings";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = UpdateOrganizationSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const updated = await updateOrganizationSettings(
      authContext.organization.id,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { settings: updated } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update organization settings";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
