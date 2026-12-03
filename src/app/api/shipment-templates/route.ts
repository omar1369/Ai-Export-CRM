import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import {
  createMilestoneTemplate,
  DEFAULT_EXPORT_MILESTONES,
  listMilestoneTemplates,
} from "@/lib/services/shipments";
import { CreateShipmentTemplateSchema } from "@/lib/validation/orders";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const templates = await listMilestoneTemplates(authContext.organization.id);
    return NextResponse.json({
      data: { templates, defaultSteps: DEFAULT_EXPORT_MILESTONES },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch milestone templates";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = CreateShipmentTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid milestone template" },
        { status: 400 }
      );
    }

    const template = await createMilestoneTemplate(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { template } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to create milestone template";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
