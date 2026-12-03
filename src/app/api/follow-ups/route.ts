import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getFollowUpBuckets } from "@/lib/services/tasks";
import { listEmailDrafts } from "@/lib/services/email-drafts";
import { getOrganizationSettings } from "@/lib/services/settings";
import { getFollowUpOperationalAlerts } from "@/lib/services/follow-ups";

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
    const timeZone = searchParams.get("timeZone") || authContext.profile.timezone || "UTC";
    const scope = searchParams.get("scope") || "assigned_to_me"; // or "all_team"
    const targetUserId = scope === "assigned_to_me" ? authContext.userId : undefined;

    const orgSettings = await getOrganizationSettings(authContext.organization.id);

    const [taskBuckets, awaitingReplyResult, pendingDraftsResult, operationalAlerts] =
      await Promise.all([
        getFollowUpBuckets(authContext.organization.id, targetUserId, timeZone),
        listEmailDrafts(authContext.organization.id, {
          status: "manually_sent",
          ownerUserId: targetUserId,
          limit: 50,
        }),
        listEmailDrafts(authContext.organization.id, {
          ownerUserId: targetUserId,
          limit: 20,
        }),
        getFollowUpOperationalAlerts(
          authContext.organization.id,
          authContext.userId,
          authContext.role,
          orgSettings.defaultFollowupHours
        ),
      ]);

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
        slaAlerts: operationalAlerts.slaAlerts,
        incompleteBriefs: operationalAlerts.incompleteBriefs,
        activeSamples: operationalAlerts.activeSamples,
        defaultFollowupHours: orgSettings.defaultFollowupHours,
        counts: {
          ...taskBuckets.counts,
          awaitingReply: awaitingReplyResult.total,
          pendingDrafts: draftsOnly.length,
          slaAlerts: operationalAlerts.slaAlerts.length,
          incompleteBriefs: operationalAlerts.incompleteBriefs.length,
          activeSamples: operationalAlerts.activeSamples.length,
        },
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load follow-ups";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
