import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { CaptureDraftInputSchema } from "@/lib/validation/capture";
import { saveCaptureDraft } from "@/lib/services/capture";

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
    const validated = CaptureDraftInputSchema.parse(body);

    const result = await saveCaptureDraft(
      authContext.organization.id,
      authContext.userId,
      {
        id: validated.id,
        attachmentId: validated.attachment_id,
        originalNotes: validated.original_notes,
        exhibitionName: validated.exhibition_name,
        exhibitionDate: validated.exhibition_date,
        exhibitionLocation: validated.exhibition_location,
      }
    );

    return NextResponse.json({
      data: {
        proposal_id: result.proposalId,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save capture draft";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
