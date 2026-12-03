import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getSampleRequestById, updateSampleRequest } from "@/lib/services/samples";
import { UpdateSampleRequestSchema } from "@/lib/validation/samples";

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
    const sample = await getSampleRequestById(authContext.organization.id, id);
    return NextResponse.json({ data: { sample } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sample request not found";
    return NextResponse.json({ error: message }, { status: 404 });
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
    const parsed = UpdateSampleRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const sample = await updateSampleRequest(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { sample } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update sample request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
