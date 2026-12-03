import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { generateEmailDraft } from "@/lib/services/email-drafts";
import { GenerateEmailDraftSchema } from "@/lib/validation/email-draft";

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
    const parsed = GenerateEmailDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const draft = await generateEmailDraft(
      authContext.organization.id,
      authContext.userId,
      {
        contactId: parsed.data.contact_id,
        interactionId: parsed.data.interaction_id,
        dealId: parsed.data.deal_id,
        channel: parsed.data.channel,
        tone: parsed.data.tone,
        customInstructions: parsed.data.custom_instructions,
      }
    );

    return NextResponse.json({ data: { draft } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate AI email draft";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
