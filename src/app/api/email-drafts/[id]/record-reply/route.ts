import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { recordEmailDraftReply } from "@/lib/services/email-drafts";
import { RecordEmailReplySchema } from "@/lib/validation/email-draft";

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
    const parsed = RecordEmailReplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const draft = await recordEmailDraftReply(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data.reply_notes
    );

    return NextResponse.json({ data: { draft } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to record email reply";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
