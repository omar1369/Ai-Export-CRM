import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { sendDraftViaConnectedInbox } from "@/lib/services/integrations";
import { SendDraftViaInboxSchema } from "@/lib/validation/integrations";

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = SendDraftViaInboxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid draft_id" },
        { status: 400 }
      );
    }

    const result = await sendDraftViaConnectedInbox(
      authContext.organization.id,
      authContext.userId,
      parsed.data.draft_id
    );

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to send email draft";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
