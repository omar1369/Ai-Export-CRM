"use client";

import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  FileCheck2,
  Clock,
  Globe2,
  Package,
  Download,
} from "lucide-react";
import {
  CurrencyBucket,
  ExportReportsSummary,
  ReportRangeKey,
} from "@/lib/services/reports";
import { formatCountryWithFlag } from "@/lib/utils/country";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/i18n/locale-provider";
import { PilotAndEventsPanel } from "@/components/reports/pilot-and-events-panel";
import type { PilotScorecardRow, TradeEventRoiRow } from "@/lib/services/pilot-events";

interface ReportsViewProps {
  reports: ExportReportsSummary;
  pilotScorecard?: PilotScorecardRow[];
  tradeEvents?: TradeEventRoiRow[];
  canManagePilot?: boolean;
}

const RANGE_OPTIONS: Array<{ key: ReportRangeKey; label: string }> = [
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "12m", label: "12 months" },
  { key: "all", label: "All time" },
];

function formatBuckets(buckets: CurrencyBucket[]): string {
  if (buckets.length === 0) return "—";
  return buckets
    .map((b) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: b.currencyCode,
        maximumFractionDigits: 0,
      }).format(b.amount)
    )
    .join(" · ");
}

export function ReportsView({
  reports,
  pilotScorecard = [],
  tradeEvents = [],
  canManagePilot = false,
}: ReportsViewProps) {
  const { dict } = useLocale();
  const rangeLabels: Record<ReportRangeKey, string> = {
    "30d": dict.reports.range30d,
    "90d": dict.reports.range90d,
    "12m": dict.reports.range12m,
    all: dict.reports.rangeAll,
  };

  return (
    <div className="space-y-6">
      {/* Header + Range Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            {dict.reports.title}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {dict.reports.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => {
            const active = reports.range === opt.key;
            return (
              <Link
                key={opt.key}
                href={`/app/reports?range=${opt.key}`}
                prefetch={false}
                className={`rounded-control px-3 py-1.5 text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary font-semibold"
                    : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
                }`}
              >
                {rangeLabels[opt.key]}
              </Link>
            );
          })}
          <a
            href={`/api/reports/export?range=${reports.range}`}
            className="inline-flex items-center gap-1 rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-muted"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Top 4 Owner KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-1 border-border bg-surface">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>{dict.reports.winRate}</span>
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
          <div className="text-2xl font-bold text-text-primary tabular-nums">
            {reports.winRatePct !== null ? `${reports.winRatePct}%` : "—"}
          </div>
          <p className="text-[11px] text-text-muted">
            {reports.wonDeals} won · {reports.lostDeals} lost
          </p>
        </Card>

        <Card className="p-4 space-y-1 border-border bg-surface">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>{dict.reports.quoteToOrderRate}</span>
            <FileCheck2 className="h-4 w-4 text-primary" />
          </div>
          <div className="text-2xl font-bold text-text-primary tabular-nums">
            {reports.quoteToOrderRatePct !== null
              ? `${reports.quoteToOrderRatePct}%`
              : "—"}
          </div>
          <p className="text-[11px] text-text-muted">
            {reports.convertedOrdersCount} order(s) / {reports.totalQuotesSentOrAccepted} quote(s)
          </p>
        </Card>

        <Card className="p-4 space-y-1 border-border bg-surface">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>{dict.reports.avgDaysToOrder}</span>
            <Clock className="h-4 w-4 text-primary" />
          </div>
          <div className="text-2xl font-bold text-text-primary tabular-nums">
            {reports.avgDaysToOrder !== null ? `${reports.avgDaysToOrder}d` : "—"}
          </div>
          <p className="text-[11px] text-text-muted">
            Across {reports.ordersWithLeadTimeCount} order(s)
          </p>
        </Card>

        <Card className="p-4 space-y-1 border-border bg-surface">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>{dict.reports.activePipeline}</span>
            <Badge variant="outline" className="text-[10px]">
              {dict.reports.byCurrency}
            </Badge>
          </div>
          <div className="text-sm font-bold text-text-primary tabular-nums pt-1 leading-snug">
            {formatBuckets(reports.activePipelineByCurrency)}
          </div>
          <p className="text-[11px] text-text-muted">
            {reports.totalDeals} deal(s) in selected window
          </p>
        </Card>
      </div>

      {/* Pipeline by Country & Product Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden border-border bg-surface">
          <div className="p-4 border-b border-border flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-text-primary">
              {dict.reports.pipelineByCountry}
            </h2>
          </div>
          {reports.pipelineByCountry.length === 0 ? (
            <p className="p-6 text-xs text-text-muted text-center">
              No deals recorded in this period yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-muted/50 text-text-muted uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-4 text-start">{dict.reports.countryCol}</th>
                    <th className="py-2.5 px-4 text-end">{dict.reports.dealsCol}</th>
                    <th className="py-2.5 px-4 text-end">{dict.reports.valueCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reports.pipelineByCountry.map((row) => (
                    <tr key={row.countryCode}>
                      <td className="py-2.5 px-4 font-medium text-text-primary">
                        {row.countryCode === "UN"
                          ? "Unspecified"
                          : formatCountryWithFlag(row.countryCode)}
                      </td>
                      <td className="py-2.5 px-4 text-end tabular-nums text-text-secondary">
                        {row.dealCount}
                      </td>
                      <td className="py-2.5 px-4 text-end tabular-nums font-semibold text-text-primary">
                        {formatBuckets(row.totalsByCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="overflow-hidden border-border bg-surface">
          <div className="p-4 border-b border-border flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-text-primary">
              {dict.reports.quotesByProduct}
            </h2>
          </div>
          {reports.quotesByProduct.length === 0 ? (
            <p className="p-6 text-xs text-text-muted text-center">
              No quoted product lines in this period yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-muted/50 text-text-muted uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-4 text-start">{dict.reports.productCol}</th>
                    <th className="py-2.5 px-4 text-end">{dict.reports.quotesCol}</th>
                    <th className="py-2.5 px-4 text-end">{dict.reports.quotedValueCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reports.quotesByProduct.map((row) => (
                    <tr key={row.productName}>
                      <td className="py-2.5 px-4 font-medium text-text-primary">
                        {row.productName}
                      </td>
                      <td className="py-2.5 px-4 text-end tabular-nums text-text-secondary">
                        {row.quoteCount}
                      </td>
                      <td className="py-2.5 px-4 text-end tabular-nums font-semibold text-text-primary">
                        {formatBuckets(row.totalsByCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {pilotScorecard.length > 0 && (
        <PilotAndEventsPanel
          initialScorecard={pilotScorecard}
          initialEvents={tradeEvents}
          canManage={canManagePilot}
        />
      )}
    </div>
  );
}
