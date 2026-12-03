import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { listSampleRequests, createSampleRequest } from "@/lib/services/samples";
import { CreateSampleRequestSchema } from "@/lib/validation/samples";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const samples = await listSampleRequests(authContext.organization.id, {
      status: searchParams.get("status") || undefined,
      dealId: searchParams.get("dealId") || undefined,
      search: searchParams.get("search") || undefined,
    });

    return NextResponse.json({ data: { samples } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load sample requests";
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
    const parsed = CreateSampleRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const sample = await createSampleRequest(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { sample } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to create sample request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
