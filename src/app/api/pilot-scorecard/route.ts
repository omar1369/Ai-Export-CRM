import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getPilotScorecard, upsertPilotTarget } from "@/lib/services/pilot-events";
import { UpsertPilotTargetSchema } from "@/lib/validation/pilot-events";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rows = await getPilotScorecard(authContext.organization.id);
    return NextResponse.json({ data: { rows } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load pilot scorecard";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = UpsertPilotTargetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid pilot target payload" },
        { status: 400 }
      );
    }

    const saved = await upsertPilotTarget(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );
    return NextResponse.json({ data: { target: saved } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to save pilot target";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
