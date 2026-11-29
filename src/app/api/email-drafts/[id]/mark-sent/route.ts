import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { markEmailDraftSent } from "@/lib/services/email-drafts";
import { MarkEmailSentSchema } from "@/lib/validation/email-draft";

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
    let notes: string | undefined;
    try {
      const body = await req.json();
      const parsed = MarkEmailSentSchema.safeParse(body);
      if (parsed.success) {
        notes = parsed.data.notes;
      }
    } catch {
      // Body is optional
    }

    const draft = await markEmailDraftSent(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      notes
    );

    return NextResponse.json({ data: { draft } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to mark email as sent";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
