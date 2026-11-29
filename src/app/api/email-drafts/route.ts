import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { listEmailDrafts, generateEmailDraft } from "@/lib/services/email-drafts";
import { GenerateEmailDraftSchema } from "@/lib/validation/email-draft";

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
    const status = searchParams.get("status") || undefined;
    const contactId = searchParams.get("contactId") || undefined;
    const ownerUserId = searchParams.get("ownerUserId") || undefined;
    const search = searchParams.get("search") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "25", 10);

    const result = await listEmailDrafts(authContext.organization.id, {
      status,
      contactId,
      ownerUserId,
      search,
      page,
      limit,
    });

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch email drafts";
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
        tone: parsed.data.tone,
        customInstructions: parsed.data.custom_instructions,
      }
    );

    return NextResponse.json({ data: { draft } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate email draft";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
