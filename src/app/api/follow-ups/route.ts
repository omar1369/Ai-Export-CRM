import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getFollowUpBuckets } from "@/lib/services/tasks";
import { listEmailDrafts } from "@/lib/services/email-drafts";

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
    const timeZone = searchParams.get("timeZone") || "UTC";
    const scope = searchParams.get("scope") || "assigned_to_me"; // or "all_team"
    const targetUserId = scope === "assigned_to_me" ? authContext.userId : undefined;

    // 1. Fetch task buckets
    const taskBuckets = await getFollowUpBuckets(
      authContext.organization.id,
      targetUserId,
      timeZone
    );

    // 2. Fetch email drafts awaiting response (manually_sent)
    const awaitingReplyResult = await listEmailDrafts(authContext.organization.id, {
      status: "manually_sent",
      ownerUserId: targetUserId,
      limit: 50,
    });

    // 3. Fetch pending drafts (ready or draft)
    const pendingDraftsResult = await listEmailDrafts(authContext.organization.id, {
      ownerUserId: targetUserId,
      limit: 20,
    });
    const draftsOnly = pendingDraftsResult.drafts.filter(
      (d) => d.status === "draft" || d.status === "ready"
    );

    return NextResponse.json({
      data: {
        dueToday: taskBuckets.dueToday,
        overdue: taskBuckets.overdue,
        upcoming: taskBuckets.upcoming,
        recentlyCompleted: taskBuckets.recentlyCompleted,
        awaitingReply: awaitingReplyResult.drafts,
        pendingDrafts: draftsOnly,
        counts: {
          ...taskBuckets.counts,
          awaitingReply: awaitingReplyResult.total,
          pendingDrafts: draftsOnly.length,
        },
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load follow-ups";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
