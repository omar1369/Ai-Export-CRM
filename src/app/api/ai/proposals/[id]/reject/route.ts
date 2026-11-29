import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { rejectCaptureProposal } from "@/lib/services/capture";

export async function POST(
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

    const { id: proposalId } = await params;

    await rejectCaptureProposal(
      authContext.organization.id,
      authContext.userId,
      proposalId
    );

    return NextResponse.json({
      data: {
        success: true,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reject proposal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
