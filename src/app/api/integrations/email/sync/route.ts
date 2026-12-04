import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  disconnectMailboxConnection,
  syncUserAllowlistedInbox,
} from "@/lib/services/integrations";

export async function POST() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await syncUserAllowlistedInbox(
      authContext.organization.id,
      authContext.userId
    );

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to sync allowlisted inbox";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await disconnectMailboxConnection(
      authContext.organization.id,
      authContext.userId
    );
    return NextResponse.json({ data: { disconnected: true } });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to disconnect mailbox";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
