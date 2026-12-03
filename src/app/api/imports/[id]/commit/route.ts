import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { commitImportBatch } from "@/lib/services/imports";
import { CommitImportBatchSchema } from "@/lib/validation/imports";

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
    const parsed = CommitImportBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const batch = await commitImportBatch(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data.resolutions
    );

    return NextResponse.json({ data: { batch } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to commit CSV import";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
