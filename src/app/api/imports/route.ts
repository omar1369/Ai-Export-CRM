import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { listImportBatches, stageAndValidateImportBatch } from "@/lib/services/imports";
import { StageImportBatchSchema } from "@/lib/validation/imports";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const batches = await listImportBatches(authContext.organization.id);
    return NextResponse.json({ data: { batches } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load import history";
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
    const parsed = StageImportBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const batch = await stageAndValidateImportBatch(
      authContext.organization.id,
      authContext.userId,
      parsed.data
    );

    return NextResponse.json({ data: { batch } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to stage CSV import";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
