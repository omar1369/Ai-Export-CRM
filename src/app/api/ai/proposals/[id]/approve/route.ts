import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { ApproveProposalInputSchema } from "@/lib/ai/schemas";
import { approveCaptureProposal } from "@/lib/services/capture";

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

    const { id: proposalId } = await params;
    const body = await req.json();
    const validatedInput = ApproveProposalInputSchema.parse(body);

    const result = await approveCaptureProposal(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      proposalId,
      validatedInput
    );

    return NextResponse.json({
      data: {
        success: true,
        contact_id: result.contactId,
        interaction_id: result.interactionId,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to approve proposal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
