import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { roundCurrency } from "@/lib/pricing/quotation-math";
import {
  PILOT_METRIC_DEFINITIONS,
  PILOT_METRIC_KEYS,
  PilotMetricKey,
} from "@/lib/validation/pilot-events";

export interface TradeEventRoiRow {
  id: string;
  name: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  budgetCost: number | null;
  currencyCode: string;
  contactsCount: number;
  quotesCount: number;
  ordersCount: number;
  orderTotalsByCurrency: Array<{ currencyCode: string; amount: number }>;
  /** Only populated when event budgetCost > 0 and orders share the exact same currency. */
  costCoveragePct: number | null;
}

export interface PilotScorecardRow {
  metricKey: PilotMetricKey;
  label: string;
  unit: string;
  direction: "lower_better" | "higher_better";
  baselineValue: number | null;
  targetValue: number | null;
  actualValue: number | null;
  sampleCount: number;
  targetMet: boolean | null;
  notes: string | null;
}

/**
 * Pure trade-fair ROI aggregator.
 * Matches contacts & deals by `trade_event_id` OR case-insensitive `exhibition_name`.
 * Strictly refuses to mix currencies when computing budget coverage %.
 */
export function computeTradeFairRoi(params: {
  events: Array<{
    id: string;
    name: string;
    location: string | null;
    startDate: string | null;
    endDate: string | null;
    budgetCost: number | null;
    currencyCode: string;
  }>;
  contacts: Array<{ id: string; tradeEventId?: string | null; exhibitionName?: string | null }>;
  deals: Array<{ id: string; tradeEventId?: string | null }>;
  quotes: Array<{ id: string; dealId: string; status: string }>;
  orders: Array<{ id: string; dealId: string; currencyCode: string; totalAmount: number }>;
}): TradeEventRoiRow[] {
  return params.events.map((ev) => {
    const normName = ev.name.trim().toLowerCase();
    const matchedContacts = params.contacts.filter(
      (c) =>
        c.tradeEventId === ev.id ||
        (c.exhibitionName && c.exhibitionName.trim().toLowerCase() === normName)
    );
    const dealIds = new Set(
      params.deals.filter((d) => d.tradeEventId === ev.id).map((d) => d.id)
    );
    const matchedQuotes = params.quotes.filter(
      (q) => dealIds.has(q.dealId) && ["approved", "sent", "accepted"].includes(q.status)
    );
    const matchedOrders = params.orders.filter((o) => dealIds.has(o.dealId));

    const byCurrency = new Map<string, number>();
    for (const o of matchedOrders) {
      const code = (o.currencyCode || "USD").toUpperCase();
      byCurrency.set(code, roundCurrency((byCurrency.get(code) || 0) + (o.totalAmount || 0)));
    }
    const orderTotalsByCurrency = Array.from(byCurrency.entries()).map(
      ([currencyCode, amount]) => ({ currencyCode, amount })
    );

    const sameCurrencyOrders = byCurrency.get(ev.currencyCode.toUpperCase()) ?? 0;
    const costCoveragePct =
      ev.budgetCost !== null && ev.budgetCost > 0 && matchedOrders.length > 0
        ? Math.round((sameCurrencyOrders / ev.budgetCost) * 1000) / 10
        : null;

    return {
      id: ev.id,
      name: ev.name,
      location: ev.location,
      startDate: ev.startDate,
      endDate: ev.endDate,
      budgetCost: ev.budgetCost,
      currencyCode: ev.currencyCode.toUpperCase(),
      contactsCount: matchedContacts.length,
      quotesCount: matchedQuotes.length,
      ordersCount: matchedOrders.length,
      orderTotalsByCurrency,
      costCoveragePct,
    };
  });
}

/**
 * Pure pilot scorecard evaluator.
 * Leaves `actualValue: null` ("Insufficient data") whenever real telemetry is absent —
 * NEVER invents performance numbers.
 */
export function computePilotScorecard(params: {
  targets: Array<{
    metricKey: PilotMetricKey;
    baselineValue: number | null;
    targetValue: number | null;
    notes: string | null;
  }>;
  actuals: Partial<
    Record<PilotMetricKey, { value: number | null; sampleCount: number }>
  >;
}): PilotScorecardRow[] {
  const targetMap = new Map(params.targets.map((t) => [t.metricKey, t]));

  return PILOT_METRIC_KEYS.map((key) => {
    const def = PILOT_METRIC_DEFINITIONS[key];
    const t = targetMap.get(key);
    const act = params.actuals[key];
    const actualValue = act?.value ?? null;
    const targetValue = t?.targetValue ?? null;

    let targetMet: boolean | null = null;
    if (actualValue !== null && targetValue !== null) {
      targetMet =
        def.direction === "lower_better"
          ? actualValue <= targetValue
          : actualValue >= targetValue;
    }

    return {
      metricKey: key,
      label: def.label,
      unit: def.unit,
      direction: def.direction,
      baselineValue: t?.baselineValue ?? null,
      targetValue,
      actualValue,
      sampleCount: act?.sampleCount ?? 0,
      targetMet,
      notes: t?.notes ?? null,
    };
  });
}

export async function listTradeEventRoi(orgId: string): Promise<TradeEventRoiRow[]> {
  const supabase = await createClient();
  const { data: eventsData, error } = await supabase
    .from("trade_events")
    .select("*")
    .eq("organization_id", orgId)
    .order("start_date", { ascending: false, nullsFirst: false });

  if (error || !eventsData) return [];

  const [{ data: contactsData }, { data: dealsData }, { data: quotesData }, { data: ordersData }] =
    await Promise.all([
      supabase
        .from("contacts")
        .select("id, trade_event_id, exhibition_name")
        .eq("organization_id", orgId),
      supabase
        .from("deals")
        .select("id, trade_event_id")
        .eq("organization_id", orgId),
      supabase
        .from("quotations")
        .select("id, deal_id, status")
        .eq("organization_id", orgId),
      supabase
        .from("orders")
        .select("id, deal_id, currency_code, total_amount")
        .eq("organization_id", orgId),
    ]);

  return computeTradeFairRoi({
    events: (eventsData as unknown as Array<Record<string, unknown>>).map((e) => ({
      id: String(e.id),
      name: String(e.name),
      location: e.location ? String(e.location) : null,
      startDate: e.start_date ? String(e.start_date).slice(0, 10) : null,
      endDate: e.end_date ? String(e.end_date).slice(0, 10) : null,
      budgetCost:
        e.budget_cost !== null && e.budget_cost !== undefined
          ? Number(e.budget_cost)
          : null,
      currencyCode: String(e.currency_code || "USD"),
    })),
    contacts: ((contactsData || []) as Array<Record<string, unknown>>).map((c) => ({
      id: String(c.id),
      tradeEventId: c.trade_event_id ? String(c.trade_event_id) : null,
      exhibitionName: c.exhibition_name ? String(c.exhibition_name) : null,
    })),
    deals: ((dealsData || []) as Array<Record<string, unknown>>).map((d) => ({
      id: String(d.id),
      tradeEventId: d.trade_event_id ? String(d.trade_event_id) : null,
    })),
    quotes: ((quotesData || []) as Array<Record<string, unknown>>).map((q) => ({
      id: String(q.id),
      dealId: String(q.deal_id),
      status: String(q.status),
    })),
    orders: ((ordersData || []) as Array<Record<string, unknown>>).map((o) => ({
      id: String(o.id),
      dealId: String(o.deal_id),
      currencyCode: String(o.currency_code || "USD"),
      totalAmount: Number(o.total_amount) || 0,
    })),
  });
}

export async function createTradeEvent(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    name: string;
    location?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    budget_cost?: number | null;
    currency_code?: string;
    notes?: string | null;
  }
) {
  if (callerRole !== "admin" && callerRole !== "manager") {
    throw new ForbiddenError("Only Administrators or Trade Managers can create trade events.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trade_events")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      location: input.location?.trim() || null,
      start_date: input.start_date ? input.start_date.slice(0, 10) : null,
      end_date: input.end_date ? input.end_date.slice(0, 10) : null,
      budget_cost: input.budget_cost ?? null,
      currency_code: (input.currency_code || "USD").toUpperCase(),
      notes: input.notes?.trim() || null,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create trade event: ${error?.message || "Unknown error"}`);
  }

  return data;
}

export async function getPilotScorecard(orgId: string): Promise<PilotScorecardRow[]> {
  const supabase = await createClient();
  const { data: targetsData } = await supabase
    .from("pilot_scorecard_targets")
    .select("*")
    .eq("organization_id", orgId);

  const [{ data: dealsData }, { data: quotesData }, { data: membersData }] =
    await Promise.all([
      supabase.from("deals").select("id, stage").eq("organization_id", orgId),
      supabase
        .from("quotations")
        .select("id, created_at, approved_at, status")
        .eq("organization_id", orgId),
      supabase
        .from("memberships")
        .select("user_id, updated_at")
        .eq("organization_id", orgId)
        .eq("status", "active"),
    ]);

  // Real Quote Win Rate from closed deals
  const deals = (dealsData || []) as Array<{ stage: string }>;
  const won = deals.filter((d) => d.stage === "won").length;
  const lost = deals.filter((d) => d.stage === "lost").length;
  const closed = won + lost;
  const winRateActual =
    closed > 0 ? Math.round((won / closed) * 1000) / 10 : null;

  // Real Quote Turnaround (created_at -> approved_at in hours)
  const turnaroundHours: number[] = [];
  for (const q of (quotesData || []) as Array<{
    created_at?: string;
    approved_at?: string | null;
  }>) {
    if (q.created_at && q.approved_at) {
      const diffMs =
        new Date(q.approved_at).getTime() - new Date(q.created_at).getTime();
      if (diffMs >= 0) turnaroundHours.push(diffMs / (1000 * 60 * 60));
    }
  }
  const avgTurnaround =
    turnaroundHours.length > 0
      ? Math.round(
          (turnaroundHours.reduce((a, b) => a + b, 0) / turnaroundHours.length) * 10
        ) / 10
      : null;

  const activeMembersCount = (membersData || []).length;

  return computePilotScorecard({
    targets: ((targetsData || []) as Array<Record<string, unknown>>).map((t) => ({
      metricKey: t.metric_key as PilotMetricKey,
      baselineValue:
        t.baseline_value !== null && t.baseline_value !== undefined
          ? Number(t.baseline_value)
          : null,
      targetValue:
        t.target_value !== null && t.target_value !== undefined
          ? Number(t.target_value)
          : null,
      notes: t.notes ? String(t.notes) : null,
    })),
    actuals: {
      first_reply_hours: { value: null, sampleCount: 0 },
      quote_turnaround_hours: {
        value: avgTurnaround,
        sampleCount: turnaroundHours.length,
      },
      followups_within_3d_pct: { value: null, sampleCount: 0 },
      quote_win_rate_pct: { value: winRateActual, sampleCount: closed },
      weekly_active_reps_pct: {
        value: null,
        sampleCount: activeMembersCount,
      },
    },
  });
}

export async function upsertPilotTarget(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    metric_key: PilotMetricKey;
    baseline_value?: number | null;
    target_value?: number | null;
    notes?: string | null;
  }
) {
  if (callerRole !== "admin" && callerRole !== "manager") {
    throw new ForbiddenError("Only Administrators or Trade Managers can edit pilot targets.");
  }

  const def = PILOT_METRIC_DEFINITIONS[input.metric_key];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pilot_scorecard_targets")
    .upsert(
      {
        organization_id: orgId,
        metric_key: input.metric_key,
        baseline_value: input.baseline_value ?? null,
        target_value: input.target_value ?? null,
        unit: def.unit,
        notes: input.notes?.trim() || null,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,metric_key" }
    )
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to save pilot target: ${error?.message || "Unknown error"}`);
  }
  return data;
}
