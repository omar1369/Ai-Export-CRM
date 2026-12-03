import {
  Role,
  MemberPermissions,
  canConfirmPayments,
} from "@/lib/auth/authorization";
import { getOrganizationSettings } from "@/lib/services/settings";
import { getFollowUpOperationalAlerts } from "@/lib/services/follow-ups";
import { listQuotations } from "@/lib/services/quotations";
import { listArtworks } from "@/lib/services/artworks";
import { listShipments } from "@/lib/services/shipments";
import { listPaymentLedger } from "@/lib/services/payments";

export interface OversightActionItem {
  id: string;
  title: string;
  subtitle: string;
  ownerName: string | null;
  nextAction: string;
  statusBadge: string;
  severity: "critical" | "warning" | "info";
  href: string;
}

export interface ExecutiveOversightSummary {
  followupHours: number;
  canViewFinanceOversight: boolean;
  incompleteBriefsAndSla: OversightActionItem[];
  samplesAwaitingAction: OversightActionItem[];
  quotesAwaitingApprovalOrResponse: OversightActionItem[];
  artworkApprovalsPending: OversightActionItem[];
  upcomingAndMissedMilestones: OversightActionItem[];
  staleShipments: OversightActionItem[];
  financeOverduePayments: OversightActionItem[];
}

/**
 * Aggregates the 7 Actionable Oversight Views for the Executive Dashboard and Operations Queue:
 * 1. Incomplete briefs & overdue post-meeting follow-ups
 * 2. Samples awaiting dispatch / buyer feedback
 * 3. Quotations awaiting approval / buyer response
 * 4. Artwork approvals pending / changes requested
 * 5. Upcoming (48h) or missed / delayed shipment milestones
 * 6. Stale active shipments (>7 days without an update)
 * 7. Finance-gated overdue / pending-verification payments (currency-separated)
 */
export async function getExecutiveOversight(params: {
  organizationId: string;
  userId: string;
  role: Role;
  permissions?: MemberPermissions | null;
  now?: Date;
}): Promise<ExecutiveOversightSummary> {
  const { organizationId, userId, role, permissions } = params;
  const now = params.now || new Date();
  const isManagerOrAdmin = role === "admin" || role === "manager";
  const allowFinance = canConfirmPayments(role, permissions);

  let followupHours = 24;
  try {
    const settings = await getOrganizationSettings(organizationId);
    followupHours = settings.defaultFollowupHours || 24;
  } catch {
    followupHours = 24;
  }

  const [alerts, quotations, artworks, shipments, ledger] = await Promise.all([
    getFollowUpOperationalAlerts(organizationId, userId, role, followupHours).catch(() => ({
      slaAlerts: [],
      incompleteBriefs: [],
      activeSamples: [],
    })),
    listQuotations(organizationId).catch(() => []),
    listArtworks(organizationId).catch(() => []),
    listShipments(organizationId).catch(() => []),
    allowFinance
      ? listPaymentLedger(organizationId).catch(() => ({
          currencySummaries: [],
          instalments: [],
        }))
      : Promise.resolve({ currencySummaries: [], instalments: [] }),
  ]);

  // 1. Incomplete briefs & overdue follow-ups
  const incompleteBriefsAndSla: OversightActionItem[] = [
    ...alerts.slaAlerts
      .filter((s) => s.isBreached)
      .map((s) => ({
        id: `sla-${s.contactId}`,
        title: s.contactName,
        subtitle: s.companyName || "Post-meeting SLA breached",
        ownerName: null,
        nextAction: `Send initial follow-up (${s.hoursElapsed}h elapsed vs ${followupHours}h target)`,
        statusBadge: `SLA Overdue (${s.hoursElapsed}h)`,
        severity: "critical" as const,
        href: `/app/contacts/${s.contactId}`,
      })),
    ...alerts.incompleteBriefs.map((b) => ({
      id: `brief-${b.dealId}`,
      title: b.dealName,
      subtitle: `${b.stageLabel} • ${b.missingInfo.join(", ") || "Buyer brief incomplete"}`,
      ownerName: b.ownerName,
      nextAction: "Complete SKU specs, packaging & destination port",
      statusBadge: b.issueType.replace(/_/g, " "),
      severity: "warning" as const,
      href: `/app/deals/${b.dealId}`,
    })),
  ];

  // 2. Samples awaiting dispatch or buyer feedback
  const samplesAwaitingAction: OversightActionItem[] = alerts.activeSamples.map((s) => ({
    id: `sample-${s.id}`,
    title: s.referenceCode,
    subtitle: `${s.recipientName}${s.dealName ? ` • ${s.dealName}` : ""}`,
    ownerName: s.ownerName,
    nextAction:
      s.status === "requested" || s.status === "preparing"
        ? "Dispatch sample & record tracking number"
        : "Follow up on per-product buyer feedback",
    statusBadge: s.statusLabel,
    severity: s.status === "feedback_pending" ? ("warning" as const) : ("info" as const),
    href: `/app/samples/${s.id}`,
  }));

  // 3. Quotations awaiting approval / buyer response
  const quotesAwaitingApprovalOrResponse: OversightActionItem[] = quotations
    .filter((q) => {
      const needsAction = ["draft", "pending_approval", "sent"].includes(q.status);
      if (!needsAction) return false;
      return isManagerOrAdmin || q.ownerUserId === userId;
    })
    .map((q) => ({
      id: `quote-${q.id}`,
      title: `${q.quoteNumber} (v${q.currentVersion})`,
      subtitle: `${q.companyName || q.dealName || "Export Offer"} • ${q.currencyCode} ${q.incoterm}`,
      ownerName: q.ownerName,
      nextAction:
        q.status === "pending_approval"
          ? "Manager/Admin review & approve offer"
          : q.status === "draft"
            ? "Finalize pricing/charges & submit for approval"
            : "Follow up with buyer for PO acceptance",
      statusBadge: q.statusLabel,
      severity:
        q.status === "pending_approval"
          ? ("critical" as const)
          : q.status === "sent"
            ? ("warning" as const)
            : ("info" as const),
      href: `/app/quotations/${q.id}`,
    }));

  // 4. Artwork approvals pending / changes requested
  const artworkApprovalsPending: OversightActionItem[] = artworks
    .filter((a) => {
      const pending = a.status !== "approved";
      if (!pending) return false;
      return isManagerOrAdmin || a.ownerUserId === userId;
    })
    .map((a) => ({
      id: `art-${a.id}`,
      title: `${a.productName} (v${a.currentVersion})`,
      subtitle: `${a.skuCode || "No SKU"}${a.dealName ? ` • ${a.dealName}` : ""}`,
      ownerName: a.ownerName,
      nextAction:
        a.status === "changes_requested"
          ? "Upload corrected print proof v" + (a.currentVersion + 1)
          : "Review artwork proof & confirm sign-off",
      statusBadge: a.statusLabel,
      severity:
        a.status === "changes_requested"
          ? ("critical" as const)
          : a.status === "internal_review"
            ? ("warning" as const)
            : ("info" as const),
      href: "/app/artworks",
    }));

  // 5. Upcoming (within 48h) or missed/delayed shipment milestones
  const todayIso = now.toISOString().slice(0, 10);
  const in48HoursIso = new Date(now.getTime() + 48 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const upcomingAndMissedMilestones: OversightActionItem[] = [];
  for (const s of shipments) {
    if (s.shipmentStatus === "delivered" || s.shipmentStatus === "cancelled") continue;
    if (!isManagerOrAdmin && !allowFinance && s.ownerUserId !== userId) continue;

    for (const m of s.milestones) {
      if (m.status === "completed" || m.status === "na") continue;
      const targetDate = m.latestEstimatedDate || m.originalPlannedDate;
      const isMissed =
        m.status === "delayed" || Boolean(targetDate && targetDate < todayIso);
      const isUpcoming = Boolean(
        targetDate && targetDate >= todayIso && targetDate <= in48HoursIso
      );

      if (isMissed || isUpcoming) {
        upcomingAndMissedMilestones.push({
          id: `ms-${m.id}`,
          title: `${s.shipmentNumber}: ${m.label}`,
          subtitle: `${s.orderNumber || "Order"}${m.delayReason ? ` • ${m.delayReason}` : ""}`,
          ownerName: m.responsibleParty,
          nextAction:
            m.nextAction ||
            (isMissed ? "Confirm actual date or update revised estimate" : "Verify upcoming milestone"),
          statusBadge: isMissed
            ? `Missed / Delayed (${targetDate || "TBD"})`
            : `Due Soon (${targetDate})`,
          severity: isMissed ? "critical" : "warning",
          href: `/app/orders/${s.orderId}`,
        });
      }
    }
  }

  // 6. Stale shipment updates (>7 days without update while active)
  const staleShipments: OversightActionItem[] = shipments
    .filter((s) => {
      if (!s.isStaleUpdate) return false;
      return isManagerOrAdmin || allowFinance || s.ownerUserId === userId;
    })
    .map((s) => ({
      id: `stale-${s.id}`,
      title: s.shipmentNumber,
      subtitle: `${s.orderNumber || "Order"} • ${s.originPort || "Origin"} → ${s.destinationPort || "Destination"}`,
      ownerName: s.responsibleParty,
      nextAction: s.nextAction || "Request carrier / forwarder status update",
      statusBadge: `Stale (>7d • ${s.updatedAt.slice(0, 10)})`,
      severity: "warning" as const,
      href: `/app/orders/${s.orderId}`,
    }));

  // 7. Finance-gated overdue & customer-reported pending verification payments
  const financeOverduePayments: OversightActionItem[] = allowFinance
    ? ledger.instalments
        .filter((i) => i.isOverdue || i.status === "customer_reported")
        .map((i) => ({
          id: `pay-${i.id}`,
          title: `${i.orderNumber || "Order"} — ${i.instalmentLabel}`,
          subtitle: `${i.currencyCode} ${i.outstandingAmount.toLocaleString()} outstanding${i.companyName ? ` • ${i.companyName}` : ""}`,
          ownerName: i.financeConfirmedByName || "Finance Desk",
          nextAction:
            i.status === "customer_reported"
              ? "Verify bank settlement & stamp Finance Confirmation"
              : "Follow up on overdue instalment & log audit note",
          statusBadge: i.isOverdue
            ? `Overdue (${i.overdueDays}d)`
            : "Customer Reported Sent",
          severity: i.isOverdue ? "critical" : "warning",
          href: "/app/payments",
        }))
    : [];

  return {
    followupHours,
    canViewFinanceOversight: allowFinance,
    incompleteBriefsAndSla,
    samplesAwaitingAction,
    quotesAwaitingApprovalOrResponse,
    artworkApprovalsPending,
    upcomingAndMissedMilestones,
    staleShipments,
    financeOverduePayments,
  };
}
