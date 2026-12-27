import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createTradeEvent, listTradeEventRoi } from "@/lib/services/pilot-events";
import { CreateTradeEventSchema } from "@/lib/validation/pilot-events";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const events = await listTradeEventRoi(authContext.organization.id);
    return NextResponse.json({ data: { events } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load trade events";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = CreateTradeEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid trade event payload" },
        { status: 400 }
      );
    }

    const event = await createTradeEvent(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );
    return NextResponse.json({ data: { event } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to create trade event";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
