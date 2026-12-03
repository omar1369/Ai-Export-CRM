import { redirect } from "next/navigation";
import { constructMetadata } from "@/lib/metadata";
import { getAuthContext } from "@/lib/auth/authorization";
import { getFollowUpBuckets } from "@/lib/services/tasks";
import { listEmailDrafts } from "@/lib/services/email-drafts";
import { getOrganizationSettings } from "@/lib/services/settings";
import { getFollowUpOperationalAlerts } from "@/lib/services/follow-ups";
import { getExecutiveOversight } from "@/lib/services/oversight";
import { FollowUpsView } from "@/components/follow-ups/follow-ups-view";
import { ExecutiveOversightPanel } from "@/components/dashboard/executive-oversight-panel";
import { CalendarCheck2 } from "lucide-react";

export const metadata = constructMetadata({
  title: "Follow-up Center",
  description: "Grouped follow-up tasks, SLA targets, incomplete briefs, sample queues, and response tracking.",
  path: "/app/follow-ups",
  noIndex: true,
});

export default async function FollowUpsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const timeZone = authContext.profile.timezone || "UTC";
  const orgSettings = await getOrganizationSettings(authContext.organization.id);

  const [
    taskBuckets,
    awaitingReplyResult,
    pendingDraftsResult,
    operationalAlerts,
    oversight,
  ] = await Promise.all([
    getFollowUpBuckets(authContext.organization.id, authContext.userId, timeZone),
    listEmailDrafts(authContext.organization.id, {
      status: "manually_sent",
      ownerUserId: authContext.userId,
      limit: 50,
    }),
    listEmailDrafts(authContext.organization.id, {
      ownerUserId: authContext.userId,
      limit: 20,
    }),
    getFollowUpOperationalAlerts(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      orgSettings.defaultFollowupHours
    ),
    getExecutiveOversight({
      organizationId: authContext.organization.id,
      userId: authContext.userId,
      role: authContext.role,
      permissions: authContext.permissions,
    }),
  ]);

  const pendingDrafts = pendingDraftsResult.drafts.filter(
    (d) => d.status === "draft" || d.status === "ready"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-text-primary">
              Follow-up & SLA Center
            </h1>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Focus your day on due tasks, post-meeting SLA alerts, incomplete buyer briefs, and active sample queues.
          </p>
        </div>
      </div>

      <FollowUpsView
        initialDueToday={taskBuckets.dueToday}
        initialOverdue={taskBuckets.overdue}
        initialUpcoming={taskBuckets.upcoming}
        initialAwaitingReply={awaitingReplyResult.drafts}
        initialPendingDrafts={pendingDrafts}
        initialRecentlyCompleted={taskBuckets.recentlyCompleted}
        counts={{
          ...taskBuckets.counts,
          awaitingReply: awaitingReplyResult.total,
          pendingDrafts: pendingDrafts.length,
        }}
        currentUserId={authContext.userId}
        currentUserRole={authContext.role}
        defaultFollowupHours={orgSettings.defaultFollowupHours}
        operationalAlerts={operationalAlerts}
      />

      <ExecutiveOversightPanel oversight={oversight} />
    </div>
  );
}
