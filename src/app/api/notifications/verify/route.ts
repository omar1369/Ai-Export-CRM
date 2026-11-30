import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { verifyDestinationRecordAccess } from "@/lib/services/notifications";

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
    const linkUrl = typeof body.linkUrl === "string" ? body.linkUrl : null;

    const result = await verifyDestinationRecordAccess(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      linkUrl
    );

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Verification failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
