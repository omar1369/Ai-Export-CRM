import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { changeDealStage } from "@/lib/services/deals";
import { ChangeDealStageSchema } from "@/lib/validation/deal";

/**
 * Manually changes a deal's stage.
 * Strictly manual: AI must NEVER invoke or trigger this stage transition.
 * Appends an audit log to deal_stage_history with actor, timestamp, previous stage, new stage, and reason.
 */
export async function POST(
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

    const { id } = await params;
    const body = await req.json();
    const parsed = ChangeDealStageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const deal = await changeDealStage(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { deal } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to change deal stage";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
