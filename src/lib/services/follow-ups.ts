import { createClient } from "@/lib/supabase/server";
import { Role } from "@/lib/auth/authorization";
import { SampleRequestSummary, listSampleRequests } from "@/lib/services/samples";
import { STAGE_LABELS, DealStage } from "@/lib/validation/deal";

export interface PostMeetingSlaAlert {
  contactId: string;
  contactName: string;
  companyName: string | null;
  capturedAt: string;
  slaDeadlineAt: string;
  isBreached: boolean;
  hoursElapsed: number;
}

export interface IncompleteBriefAlert {
  dealId: string;
  dealName: string;
  stageLabel: string;
  ownerName: string | null;
  issueType: "missing_brief" | "missing_products" | "open_gaps";
  missingInfo: string[];
}

export interface FollowUpOperationalAlerts {
  slaAlerts: PostMeetingSlaAlert[];
  incompleteBriefs: IncompleteBriefAlert[];
  activeSamples: SampleRequestSummary[];
}

/**
 * Computes pure SLA breach status from capture timestamp & configured hours.
 */
export function evaluatePostMeetingSla(
  capturedAtIso: string,
  followupHours: number,
  now = new Date()
): { slaDeadlineAt: string; isBreached: boolean; hoursElapsed: number } {
  const safeHours = Math.min(720, Math.max(1, Math.round(followupHours) || 24));
  const capturedMs = new Date(capturedAtIso).getTime();
  const deadlineMs = capturedMs + safeHours * 60 * 60 * 1000;
  const hoursElapsed = Math.max(0, Math.round((now.getTime() - capturedMs) / (60 * 60 * 1000)));
  return {
    slaDeadlineAt: new Date(deadlineMs).toISOString(),
    isBreached: now.getTime() > deadlineMs,
    hoursElapsed,
  };
}

/**
 * Aggregates M2 operational alert queues for Follow-ups & SLA enforcement:
 * 1. Contacts awaiting initial follow-up relative to configurable post-meeting SLA (e.g. 24h)
 * 2. Active opportunities with incomplete Buyer Briefs or unresolved missing info tags
 * 3. Samples awaiting dispatch or buyer feedback
 */
export async function getFollowUpOperationalAlerts(
  orgId: string,
  userId: string,
  role: Role,
  followupHours = 24
): Promise<FollowUpOperationalAlerts> {
  const supabase = await createClient();
  const isManagerOrAdmin = role === "admin" || role === "manager";
  const slaAlerts: PostMeetingSlaAlert[] = [];
  const incompleteBriefs: IncompleteBriefAlert[] = [];
  let activeSamples: SampleRequestSummary[] = [];

  // 1. Evaluate new/uncontacted leads from last 14 days against post-meeting SLA
  try {
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    let contactQuery = supabase
      .from("contacts")
      .select("id, full_name, status, created_at, external_companies(name)")
      .eq("organization_id", orgId)
      .in("status", ["new", "qualifying"])
      .gte("created_at", fourteenDaysAgo)
      .is("archived_at", null)
      .order("created_at", { ascending: true })
      .limit(20);

    if (!isManagerOrAdmin) {
      contactQuery = contactQuery.eq("assigned_to", userId);
    }

    const { data: recentLeads } = await contactQuery;
    if (recentLeads && recentLeads.length > 0) {
      const contactIds = recentLeads.map((c) => c.id);
      const { data: sentDrafts } = await supabase
        .from("email_drafts")
        .select("contact_id, status")
        .eq("organization_id", orgId)
        .in("contact_id", contactIds)
        .in("status", ["manually_sent", "reply_recorded"]);

      const contactedSet = new Set((sentDrafts || []).map((d) => d.contact_id));
      for (const lead of recentLeads) {
        if (contactedSet.has(lead.id)) continue;
        const comp = lead.external_companies as { name?: string } | null;
        const evalRes = evaluatePostMeetingSla(lead.created_at, followupHours);
        slaAlerts.push({
          contactId: lead.id,
          contactName: lead.full_name,
          companyName: comp?.name || null,
          capturedAt: lead.created_at,
          ...evalRes,
        });
      }
    }
  } catch {
    // Gracefully degrade if table unavailable in partial mocks
  }

  // 2. Incomplete Buyer Briefs across active opportunities
  try {
    let dealsQuery = supabase
      .from("deals")
      .select("id, name, stage, owner:profiles!deals_owner_user_id_fkey(full_name)")
      .eq("organization_id", orgId)
      .not("stage", "in", '("won","lost")')
      .order("updated_at", { ascending: false })
      .limit(30);

    if (!isManagerOrAdmin) {
      dealsQuery = dealsQuery.eq("owner_user_id", userId);
    }

    const { data: activeDeals } = await dealsQuery;
    if (activeDeals && activeDeals.length > 0) {
      const dealIds = activeDeals.map((d) => d.id);
      const { data: briefsData } = await supabase
        .from("buyer_briefs")
        .select("id, deal_id, missing_info, buyer_brief_items(id)")
        .eq("organization_id", orgId)
        .in("deal_id", dealIds);

      const briefByDeal = new Map<
        string,
        { missingInfo: string[]; itemCount: number }
      >();
      for (const b of briefsData || []) {
        const missing = Array.isArray(b.missing_info) ? (b.missing_info as string[]) : [];
        const items = Array.isArray(b.buyer_brief_items) ? b.buyer_brief_items : [];
        briefByDeal.set(b.deal_id, { missingInfo: missing, itemCount: items.length });
      }

      for (const d of activeDeals) {
        const owner = d.owner as { full_name?: string } | null;
        const stageLabel = STAGE_LABELS[d.stage as DealStage] || d.stage;
        const info = briefByDeal.get(d.id);

        if (!info) {
          incompleteBriefs.push({
            dealId: d.id,
            dealName: d.name,
            stageLabel,
            ownerName: owner?.full_name || null,
            issueType: "missing_brief",
            missingInfo: ["No structured Buyer Brief created yet"],
          });
        } else if (info.itemCount === 0) {
          incompleteBriefs.push({
            dealId: d.id,
            dealName: d.name,
            stageLabel,
            ownerName: owner?.full_name || null,
            issueType: "missing_products",
            missingInfo: ["No SKU product lines entered"],
          });
        } else if (info.missingInfo.length > 0) {
          incompleteBriefs.push({
            dealId: d.id,
            dealName: d.name,
            stageLabel,
            ownerName: owner?.full_name || null,
            issueType: "open_gaps",
            missingInfo: info.missingInfo,
          });
        }
      }
    }
  } catch {
    // Gracefully degrade if table unavailable in partial mocks
  }

  // 3. Samples awaiting dispatch or buyer feedback
  try {
    const allSamples = await listSampleRequests(orgId);
    activeSamples = allSamples.filter(
      (s) =>
        ["requested", "preparing", "dispatched", "received", "feedback_pending"].includes(
          s.status
        ) &&
        (isManagerOrAdmin || s.ownerUserId === userId)
    );
  } catch {
    activeSamples = [];
  }

  return {
    slaAlerts,
    incompleteBriefs,
    activeSamples,
  };
}
