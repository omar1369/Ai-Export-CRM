import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { updateShipmentMilestone } from "@/lib/services/shipments";
import { UpdateMilestoneSchema } from "@/lib/validation/orders";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; milestoneId: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id, milestoneId } = await params;
    const body = await req.json();
    const parsed = UpdateMilestoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid milestone update" },
        { status: 400 }
      );
    }

    const shipment = await updateShipmentMilestone(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      milestoneId,
      parsed.data
    );

    return NextResponse.json({ data: { shipment } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to update shipment milestone";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
