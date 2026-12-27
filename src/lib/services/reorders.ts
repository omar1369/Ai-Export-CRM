import { createClient } from "@/lib/supabase/server";

export interface ReorderOpportunity {
  companyId: string;
  companyName: string;
  dealId: string | null;
  lastOrderId: string;
  lastOrderNumber: string;
  lastOrderDate: string;
  cycleDays: number;
  cycleSource: "configured" | "inferred_from_orders";
  expectedReorderDate: string;
  daysUntilDue: number;
  isOverdue: boolean;
  lastCurrencyCode: string;
  lastOrderAmount: number;
}

export interface PureReorderInput {
  companies: Array<{
    id: string;
    name: string;
    reorderCycleDays?: number | null;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    companyId: string | null;
    dealId: string | null;
    orderDate: string; // ISO date string
    currencyCode: string;
    totalAmount: number;
    orderStatus: string;
  }>;
  now?: Date;
  lookaheadDays?: number;
}

/**
 * Pure buying-cycle reorder prompt detector.
 * - Uses explicit `company.reorderCycleDays` when configured.
 * - Otherwise infers median interval when >= 2 non-cancelled orders exist (minimum 7d).
 * - Surfaces prompts only when due within `lookaheadDays` (default 7d) or overdue.
 * - Never auto-creates quotes or mutates prior orders.
 */
export function evaluateReorderOpportunities(
  input: PureReorderInput
): ReorderOpportunity[] {
  const nowMs = (input.now ?? new Date()).getTime();
  const lookahead = input.lookaheadDays ?? 7;

  const ordersByCompany = new Map<string, PureReorderInput["orders"]>();
  for (const o of input.orders) {
    if (!o.companyId || o.orderStatus === "cancelled") continue;
    const list = ordersByCompany.get(o.companyId) || [];
    list.push(o);
    ordersByCompany.set(o.companyId, list);
  }

  const out: ReorderOpportunity[] = [];
  for (const comp of input.companies) {
    const compOrders = (ordersByCompany.get(comp.id) || []).sort(
      (a, b) => new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime()
    );
    if (compOrders.length === 0) continue;

    let cycleDays: number | null =
      comp.reorderCycleDays && comp.reorderCycleDays >= 7
        ? Math.round(comp.reorderCycleDays)
        : null;
    let cycleSource: "configured" | "inferred_from_orders" = "configured";

    if (cycleDays === null && compOrders.length >= 2) {
      const diffs: number[] = [];
      for (let i = 1; i < compOrders.length; i++) {
        const diffDays =
          (new Date(compOrders[i].orderDate).getTime() -
            new Date(compOrders[i - 1].orderDate).getTime()) /
          (1000 * 60 * 60 * 24);
        if (diffDays >= 7) diffs.push(diffDays);
      }
      if (diffs.length > 0) {
        diffs.sort((a, b) => a - b);
        const mid = Math.floor(diffs.length / 2);
        const median =
          diffs.length % 2 === 0
            ? (diffs[mid - 1] + diffs[mid]) / 2
            : diffs[mid];
        cycleDays = Math.round(median);
        cycleSource = "inferred_from_orders";
      }
    }

    if (cycleDays === null) continue;

    const latest = compOrders[compOrders.length - 1];
    const latestMs = new Date(latest.orderDate).getTime();
    const expectedMs = latestMs + cycleDays * 24 * 60 * 60 * 1000;
    const daysUntilDue = Math.ceil((expectedMs - nowMs) / (1000 * 60 * 60 * 24));

    if (daysUntilDue <= lookahead) {
      out.push({
        companyId: comp.id,
        companyName: comp.name,
        dealId: latest.dealId,
        lastOrderId: latest.id,
        lastOrderNumber: latest.orderNumber,
        lastOrderDate: latest.orderDate.slice(0, 10),
        cycleDays,
        cycleSource,
        expectedReorderDate: new Date(expectedMs).toISOString().slice(0, 10),
        daysUntilDue,
        isOverdue: daysUntilDue < 0,
        lastCurrencyCode: (latest.currencyCode || "USD").toUpperCase(),
        lastOrderAmount: Number(latest.totalAmount) || 0,
      });
    }
  }

  return out.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

export async function getReorderOpportunities(
  orgId: string
): Promise<ReorderOpportunity[]> {
  const supabase = await createClient();

  const [{ data: companiesData }, { data: ordersData }] = await Promise.all([
    supabase
      .from("external_companies")
      .select("id, name, reorder_cycle_days")
      .eq("organization_id", orgId)
      .is("archived_at", null),
    supabase
      .from("orders")
      .select(
        "id, order_number, external_company_id, deal_id, created_at, currency_code, total_amount, order_status"
      )
      .eq("organization_id", orgId),
  ]);

  if (!companiesData || !ordersData) return [];

  return evaluateReorderOpportunities({
    companies: (companiesData as Array<Record<string, unknown>>).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      reorderCycleDays:
        c.reorder_cycle_days !== null && c.reorder_cycle_days !== undefined
          ? Number(c.reorder_cycle_days)
          : null,
    })),
    orders: (ordersData as Array<Record<string, unknown>>).map((o) => ({
      id: String(o.id),
      orderNumber: String(o.order_number),
      companyId: o.external_company_id ? String(o.external_company_id) : null,
      dealId: o.deal_id ? String(o.deal_id) : null,
      orderDate: String(o.created_at),
      currencyCode: String(o.currency_code || "USD"),
      totalAmount: Number(o.total_amount) || 0,
      orderStatus: String(o.order_status || "draft_order"),
    })),
  });
}
