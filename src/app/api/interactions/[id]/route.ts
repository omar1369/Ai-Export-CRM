import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getInteractionById, updateInteractionNotes } from "@/lib/services/interactions";

export async function GET(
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

    const { id } = await params;
    const interaction = await getInteractionById(authContext.organization.id, id);

    if (!interaction) {
      return NextResponse.json({ error: "Interaction not found" }, { status: 404 });
    }

    return NextResponse.json({ data: interaction });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch interaction";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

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

    const { id } = await params;
    const body = await req.json();

    if (!body.original_notes || !body.original_notes.trim()) {
      return NextResponse.json({ error: "Original notes are required" }, { status: 400 });
    }

    await updateInteractionNotes(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      body.original_notes
    );

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update interaction notes";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
