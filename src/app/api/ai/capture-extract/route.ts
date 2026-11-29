import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { runCaptureExtraction } from "@/lib/services/capture";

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

    const result = await runCaptureExtraction(
      authContext.organization.id,
      authContext.userId,
      {
        proposalId: body.proposal_id,
        attachmentId: body.attachment_id,
        originalNotes: body.original_notes || "",
        exhibitionContext: body.exhibition_context,
      }
    );

    return NextResponse.json({
      data: {
        proposal_id: result.proposalId,
        proposal: result.proposal,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "AI extraction encountered an error";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
