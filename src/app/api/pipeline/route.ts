import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getPipelineBoard } from "@/lib/services/deals";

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
    const search = searchParams.get("search") || undefined;
    const ownerUserId = searchParams.get("ownerUserId") || undefined;

    const board = await getPipelineBoard(authContext.organization.id, {
      search,
      ownerUserId,
    });

    return NextResponse.json({ data: board });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load pipeline board";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
