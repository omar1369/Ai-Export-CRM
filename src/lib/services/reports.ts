import { createClient } from "@/lib/supabase/server";

export type ReportRangeKey = "30d" | "90d" | "12m" | "all";

export interface CurrencyBucket {
  currencyCode: string;
  amount: number;
  count: number;
}

export interface CountryPipelineRow {
  countryCode: string;
  dealCount: number;
  totalsByCurrency: CurrencyBucket[];
}

export interface ProductQuoteRow {
  productName: string;
  quoteCount: number;
  totalsByCurrency: CurrencyBucket[];
}

export interface ExportReportsSummary {
  range: ReportRangeKey;
  totalDeals: number;
  wonDeals: number;
  lostDeals: number;
  winRatePct: number | null;
  totalQuotesSentOrAccepted: number;
  convertedOrdersCount: number;
  quoteToOrderRatePct: number | null;
  avgDaysToOrder: number | null;
  ordersWithLeadTimeCount: number;
  pipelineByCountry: CountryPipelineRow[];
  quotesByProduct: ProductQuoteRow[];
  activePipelineByCurrency: CurrencyBucket[];
}

export function getRangeStartIso(range: ReportRangeKey, now = new Date()): string | null {
  if (range === "all") return null;
  const days = range === "30d" ? 30 : range === "90d" ? 90 : 365;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

export interface PureReportDealInput {
  id: string;
  stage: string;
  expectedValue: number | null;
  currencyCode: string;
  countryCode: string | null;
  createdAt: string;
}

export interface PureReportQuoteInput {
  id: string;
  status: string;
  currencyCode: string;
  lines: Array<{ productName: string; lineTotal: number }>;
}

export interface PureReportOrderInput {
  id: string;
  dealId: string;
  quotationId: string | null;
  createdAt: string;
}

/**
 * Pure aggregation engine for owner reports.
 * Strictly separates every monetary total by currency — never sums USD + EUR together.
 */
export function computeExportReportsMetrics(params: {
  range: ReportRangeKey;
  deals: PureReportDealInput[];
  quotes: PureReportQuoteInput[];
  orders: PureReportOrderInput[];
}): ExportReportsSummary {
  const { range, deals, quotes, orders } = params;

  const wonDeals = deals.filter((d) => d.stage === "won").length;
  const lostDeals = deals.filter((d) => d.stage === "lost").length;
  const closedDeals = wonDeals + lostDeals;
  const winRatePct =
    closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 1000) / 10 : null;

  const totalQuotesSentOrAccepted = quotes.filter((q) =>
    ["sent", "accepted", "approved"].includes(q.status)
  ).length;
  const convertedOrdersCount = orders.filter((o) => Boolean(o.quotationId)).length;
  const quoteToOrderRatePct =
    totalQuotesSentOrAccepted > 0
      ? Math.round((convertedOrdersCount / totalQuotesSentOrAccepted) * 1000) / 10
      : null;

  const dealCreatedById = new Map<string, number>();
  for (const d of deals) {
    dealCreatedById.set(d.id, new Date(d.createdAt).getTime());
  }

  const leadTimesDays: number[] = [];
  for (const o of orders) {
    const startMs = dealCreatedById.get(o.dealId);
    const endMs = new Date(o.createdAt).getTime();
    if (startMs && endMs >= startMs) {
      leadTimesDays.push((endMs - startMs) / (1000 * 60 * 60 * 24));
    }
  }
  const avgDaysToOrder =
    leadTimesDays.length > 0
      ? Math.round(
          (leadTimesDays.reduce((a, b) => a + b, 0) / leadTimesDays.length) * 10
        ) / 10
      : null;

  // Helper to add currency totals without ever mixing currencies
  const addToBucket = (map: Map<string, CurrencyBucket>, currency: string, amount: number) => {
    const code = (currency || "USD").toUpperCase();
    const existing = map.get(code) || { currencyCode: code, amount: 0, count: 0 };
    existing.amount = Math.round((existing.amount + amount) * 100) / 100;
    existing.count += 1;
    map.set(code, existing);
  };

  const activeCurrencyMap = new Map<string, CurrencyBucket>();
  const countryMap = new Map<
    string,
    { dealCount: number; byCurrency: Map<string, CurrencyBucket> }
  >();

  for (const d of deals) {
    if (d.stage !== "lost" && d.expectedValue !== null && d.expectedValue > 0) {
      addToBucket(activeCurrencyMap, d.currencyCode, d.expectedValue);
    }
    const country = d.countryCode?.trim().toUpperCase() || "UN";
    const entry = countryMap.get(country) || {
      dealCount: 0,
      byCurrency: new Map<string, CurrencyBucket>(),
    };
    entry.dealCount += 1;
    if (d.expectedValue !== null && d.expectedValue > 0) {
      addToBucket(entry.byCurrency, d.currencyCode, d.expectedValue);
    }
    countryMap.set(country, entry);
  }

  const pipelineByCountry: CountryPipelineRow[] = Array.from(countryMap.entries())
    .map(([countryCode, val]) => ({
      countryCode,
      dealCount: val.dealCount,
      totalsByCurrency: Array.from(val.byCurrency.values()).sort(
        (a, b) => b.amount - a.amount
      ),
    }))
    .sort((a, b) => b.dealCount - a.dealCount)
    .slice(0, 10);

  const productMap = new Map<
    string,
    { quoteIds: Set<string>; byCurrency: Map<string, CurrencyBucket> }
  >();
  for (const q of quotes) {
    for (const line of q.lines) {
      const name = line.productName.trim() || "Unspecified Product";
      const entry = productMap.get(name) || {
        quoteIds: new Set<string>(),
        byCurrency: new Map<string, CurrencyBucket>(),
      };
      entry.quoteIds.add(q.id);
      if (line.lineTotal > 0) {
        addToBucket(entry.byCurrency, q.currencyCode, line.lineTotal);
      }
      productMap.set(name, entry);
    }
  }

  const quotesByProduct: ProductQuoteRow[] = Array.from(productMap.entries())
    .map(([productName, val]) => ({
      productName,
      quoteCount: val.quoteIds.size,
      totalsByCurrency: Array.from(val.byCurrency.values()).sort(
        (a, b) => b.amount - a.amount
      ),
    }))
    .sort((a, b) => b.quoteCount - a.quoteCount)
    .slice(0, 10);

  return {
    range,
    totalDeals: deals.length,
    wonDeals,
    lostDeals,
    winRatePct,
    totalQuotesSentOrAccepted,
    convertedOrdersCount,
    quoteToOrderRatePct,
    avgDaysToOrder,
    ordersWithLeadTimeCount: leadTimesDays.length,
    pipelineByCountry,
    quotesByProduct,
    activePipelineByCurrency: Array.from(activeCurrencyMap.values()).sort(
      (a, b) => b.amount - a.amount
    ),
  };
}

export async function getExportReports(
  orgId: string,
  range: ReportRangeKey = "90d"
): Promise<ExportReportsSummary> {
  const supabase = await createClient();
  const startIso = getRangeStartIso(range);

  let dealsQuery = supabase
    .from("deals")
    .select(
      "id, stage, expected_value, currency_code, created_at, external_companies(country_code)"
    )
    .eq("organization_id", orgId);
  if (startIso) dealsQuery = dealsQuery.gte("created_at", startIso);

  let quotesQuery = supabase
    .from("quotations")
    .select("id, status, current_version, currency_code, created_at")
    .eq("organization_id", orgId);
  if (startIso) quotesQuery = quotesQuery.gte("created_at", startIso);

  let ordersQuery = supabase
    .from("orders")
    .select("id, deal_id, quotation_id, created_at")
    .eq("organization_id", orgId);
  if (startIso) ordersQuery = ordersQuery.gte("created_at", startIso);

  const [{ data: dealsData }, { data: quotesData }, { data: ordersData }] =
    await Promise.all([dealsQuery, quotesQuery, ordersQuery]);

  const rawQuotes = (quotesData || []) as Array<Record<string, unknown>>;
  const quoteIds = rawQuotes.map((q) => String(q.id));
  const versionByQuote = new Map<string, number>();
  for (const q of rawQuotes) {
    versionByQuote.set(String(q.id), Number(q.current_version) || 1);
  }

  let rawLines: Array<Record<string, unknown>> = [];
  if (quoteIds.length > 0) {
    const { data: linesData } = await supabase
      .from("quotation_line_items")
      .select("quotation_id, version_number, product_name, line_total")
      .eq("organization_id", orgId)
      .in("quotation_id", quoteIds);
    rawLines = (linesData || []) as Array<Record<string, unknown>>;
  }

  const linesByQuote = new Map<string, Array<{ productName: string; lineTotal: number }>>();
  for (const l of rawLines) {
    const qId = String(l.quotation_id);
    if (Number(l.version_number) !== (versionByQuote.get(qId) || 1)) continue;
    const list = linesByQuote.get(qId) || [];
    list.push({
      productName: String(l.product_name || ""),
      lineTotal: Number(l.line_total) || 0,
    });
    linesByQuote.set(qId, list);
  }

  const deals: PureReportDealInput[] = ((dealsData || []) as Array<Record<string, unknown>>).map(
    (d) => {
      const comp = d.external_companies as { country_code?: string | null } | null;
      return {
        id: String(d.id),
        stage: String(d.stage),
        expectedValue: d.expected_value !== null ? Number(d.expected_value) : null,
        currencyCode: String(d.currency_code || "USD"),
        countryCode: comp?.country_code ? String(comp.country_code) : null,
        createdAt: String(d.created_at),
      };
    }
  );

  const quotes: PureReportQuoteInput[] = rawQuotes.map((q) => ({
    id: String(q.id),
    status: String(q.status),
    currencyCode: String(q.currency_code || "USD"),
    lines: linesByQuote.get(String(q.id)) || [],
  }));

  const orders: PureReportOrderInput[] = ((ordersData || []) as Array<Record<string, unknown>>).map(
    (o) => ({
      id: String(o.id),
      dealId: String(o.deal_id),
      quotationId: o.quotation_id ? String(o.quotation_id) : null,
      createdAt: String(o.created_at),
    })
  );

  return computeExportReportsMetrics({ range, deals, quotes, orders });
}
