import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getEmailDraftById, saveEmailDraft, archiveEmailDraft } from "@/lib/services/email-drafts";
import { SaveEmailDraftSchema } from "@/lib/validation/email-draft";

export async function GET(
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

    const { id } = await params;
    const draft = await getEmailDraftById(authContext.organization.id, id);
    return NextResponse.json({ data: { draft } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Draft not found";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}

export async function PATCH(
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
    const parsed = SaveEmailDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const draft = await saveEmailDraft(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      {
        subject: parsed.data.subject,
        body: parsed.data.body,
        recipientEmail: parsed.data.recipient_email,
        recipientName: parsed.data.recipient_name,
        recipientPhone: parsed.data.recipient_phone,
        whatsappBody: parsed.data.whatsapp_body,
        channel: parsed.data.channel,
        status: parsed.data.status,
      }
    );

    return NextResponse.json({ data: { draft } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update draft";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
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

    const { id } = await params;
    await archiveEmailDraft(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id
    );

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to archive draft";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
