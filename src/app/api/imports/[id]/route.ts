import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getImportBatchDetail } from "@/lib/services/imports";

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
    const batch = await getImportBatchDetail(authContext.organization.id, id);
    return NextResponse.json({ data: { batch } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Import batch not found";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}
