import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getFollowUpBuckets } from "@/lib/services/tasks";
import { getFollowUpOperationalAlerts } from "@/lib/services/follow-ups";
import { listEmailDrafts } from "@/lib/services/email-drafts";
import { listQuotations } from "@/lib/services/quotations";
import { getOrganizationSettings } from "@/lib/services/settings";
import { getReorderOpportunities } from "@/lib/services/reorders";
import {
  TodayActionItem,
  TodayWorkspaceView,
} from "@/components/today/today-workspace-view";

export const metadata = {
  title: "Today",
  description: "Follow-ups due today, overdue items, drafts, and quotes expiring soon.",
};

export default async function TodayPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const userId = authContext.userId;
  const role = authContext.role;
  const isManagerOrAdmin = role === "admin" || role === "manager";
  const tz = authContext.profile.timezone || "UTC";

  let followupHours = 24;
  try {
    const settings = await getOrganizationSettings(orgId);
    followupHours = settings.defaultFollowupHours || 24;
  } catch {
    followupHours = 24;
  }

  const [buckets, alerts, draftsRes, quotes, reorders] = await Promise.all([
    getFollowUpBuckets(orgId, isManagerOrAdmin ? undefined : userId, tz).catch(() => ({
      overdue: [],
      dueToday: [],
      upcoming: [],
      noDueDate: [],
      counts: { overdue: 0, dueToday: 0, upcoming: 0, noDueDate: 0 },
    })),
    getFollowUpOperationalAlerts(orgId, userId, role, followupHours).catch(() => ({
      slaAlerts: [],
      incompleteBriefs: [],
      activeSamples: [],
    })),
    listEmailDrafts(orgId, { limit: 40 }).catch(() => ({
      drafts: [],
      total: 0,
      totalPages: 1,
      currentPage: 1,
    })),
    listQuotations(orgId).catch(() => []),
    getReorderOpportunities(orgId).catch(() => []),
  ]);

  const items: TodayActionItem[] = [];

  // 1. Overdue SLA leads
  for (const s of alerts.slaAlerts.filter((a) => a.isBreached)) {
    items.push({
      id: `sla-${s.contactId}`,
      category: "overdue",
      title: s.contactName,
      subtitle: `${s.companyName ? `${s.companyName} · ` : ""}Waiting for initial follow-up`,
      badgeText: `Overdue (${s.hoursElapsed}h)`,
      href: `/app/contacts/${s.contactId}`,
      dueDateLabel: `Target: ${followupHours}h after capture`,
    });
  }

  // 2. Overdue tasks
  for (const t of buckets.overdue) {
    items.push({
      id: `task-od-${t.id}`,
      taskId: t.id,
      category: "overdue",
      title: t.title,
      subtitle: t.contactName ? `Buyer: ${t.contactName}` : "Follow-up task",
      badgeText: "Overdue Task",
      href: `/app/tasks/${t.id}`,
      dueDateLabel: t.dueAt ? `Due ${new Date(t.dueAt).toLocaleDateString()}` : null,
    });
  }

  // 3. Due today tasks
  for (const t of buckets.dueToday) {
    items.push({
      id: `task-td-${t.id}`,
      taskId: t.id,
      category: "due_today",
      title: t.title,
      subtitle: t.contactName ? `Buyer: ${t.contactName}` : "Follow-up task",
      badgeText: "Due Today",
      href: `/app/tasks/${t.id}`,
      dueDateLabel: t.dueAt ? `Due today` : null,
    });
  }

  // 4. Drafts waiting to be sent
  for (const d of draftsRes.drafts) {
    if (d.status === "draft" || d.status === "ready") {
      items.push({
        id: `draft-${d.id}`,
        category: "draft",
        title: d.subject || "Email Draft",
        subtitle: `To: ${d.recipientName || d.recipientEmail}`,
        badgeText: d.status === "ready" ? "Ready to Send" : "Draft",
        href: `/app/email-drafts/${d.id}`,
      });
    } else if (d.status === "manually_sent") {
      items.push({
        id: `reply-${d.id}`,
        category: "waiting_reply",
        title: d.subject || "Follow-up Sent",
        subtitle: `Waiting for reply from ${d.recipientName || d.recipientEmail}`,
        badgeText: "Waiting for Reply",
        href: `/app/email-drafts/${d.id}`,
      });
    }
  }

  // 5. Quotes sent awaiting buyer reply or expiring within 7 days
  const nowMs = Date.now();
  const sevenDaysMs = nowMs + 7 * 24 * 60 * 60 * 1000;
  for (const q of quotes) {
    if (!["approved", "sent"].includes(q.status)) continue;
    const expMs = q.validityDate ? new Date(q.validityDate).getTime() : null;
    if (expMs && expMs <= sevenDaysMs) {
      items.push({
        id: `quote-exp-${q.id}`,
        category: "quote_expiring",
        title: `${q.quoteNumber} (v${q.currentVersion})`,
        subtitle: `${q.companyName || q.dealName || "Export Offer"} · ${q.currencyCode}`,
        badgeText: expMs < nowMs ? "Expired" : "Expiring Soon",
        href: `/app/quotations/${q.id}`,
        dueDateLabel: q.validityDate ? `Valid until ${q.validityDate}` : null,
      });
    } else if (q.status === "sent") {
      items.push({
        id: `quote-wait-${q.id}`,
        category: "waiting_reply",
        title: `${q.quoteNumber} (v${q.currentVersion})`,
        subtitle: `${q.companyName || q.dealName || "Export Offer"} · Waiting on buyer`,
        badgeText: "Quote Sent",
        href: `/app/quotations/${q.id}`,
      });
    }
  }

  // 6. Buying-cycle reorder prompts (configured cadence or inferred from 2+ orders)
  for (const ro of reorders) {
    items.push({
      id: `reorder-${ro.companyId}`,
      category: ro.isOverdue ? "overdue" : "due_today",
      title: `Reorder Prompt: ${ro.companyName}`,
      subtitle: `Last order ${ro.lastOrderNumber} (${ro.lastCurrencyCode} ${ro.lastOrderAmount.toLocaleString("en-US")}) · ${ro.cycleDays}d cycle (${ro.cycleSource === "configured" ? "configured" : "inferred"})`,
      badgeText: ro.isOverdue ? "Reorder Overdue" : "Reorder Due Soon",
      href: ro.dealId ? `/app/deals/${ro.dealId}` : `/app/companies/${ro.companyId}`,
      dueDateLabel: `Expected reorder: ${ro.expectedReorderDate}`,
    });
  }

  return <TodayWorkspaceView items={items} followupHours={followupHours} />;
}
