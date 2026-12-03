import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { recordWhatsAppDraftAction } from "@/lib/services/email-drafts";
import { RecordWhatsAppActionSchema } from "@/lib/validation/email-draft";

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
    const parsed = RecordWhatsAppActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const draft = await recordWhatsAppDraftAction(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data.action,
      parsed.data.notes
    );

    return NextResponse.json({ data: { draft } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to log WhatsApp action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
