"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  PackageCheck,
  FileText,
  Layers,
  Ship,
  Clock,
  Landmark,
  ArrowRight,
  Lock,
  CheckCircle2,
} from "lucide-react";
import {
  ExecutiveOversightSummary,
  OversightActionItem,
} from "@/lib/services/oversight";

interface ExecutiveOversightPanelProps {
  oversight: ExecutiveOversightSummary;
}

type OversightTabKey =
  | "incompleteBriefsAndSla"
  | "samplesAwaitingAction"
  | "quotesAwaitingApprovalOrResponse"
  | "artworkApprovalsPending"
  | "upcomingAndMissedMilestones"
  | "staleShipments"
  | "financeOverduePayments";

const SEVERITY_BADGE: Record<OversightActionItem["severity"], string> = {
  critical: "border-rose-300 bg-rose-50 text-rose-800",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-slate-200 bg-slate-100 text-slate-700",
};

export function ExecutiveOversightPanel({
  oversight,
}: ExecutiveOversightPanelProps) {
  const views: Array<{
    key: OversightTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    items: OversightActionItem[];
    locked?: boolean;
  }> = [
    {
      key: "incompleteBriefsAndSla",
      label: "Briefs & SLA",
      icon: AlertTriangle,
      items: oversight.incompleteBriefsAndSla,
    },
    {
      key: "samplesAwaitingAction",
      label: "Samples Queue",
      icon: PackageCheck,
      items: oversight.samplesAwaitingAction,
    },
    {
      key: "quotesAwaitingApprovalOrResponse",
      label: "Quotes Pending",
      icon: FileText,
      items: oversight.quotesAwaitingApprovalOrResponse,
    },
    {
      key: "artworkApprovalsPending",
      label: "Artwork Approvals",
      icon: Layers,
      items: oversight.artworkApprovalsPending,
    },
    {
      key: "upcomingAndMissedMilestones",
      label: "Milestones Due/Missed",
      icon: Ship,
      items: oversight.upcomingAndMissedMilestones,
    },
    {
      key: "staleShipments",
      label: "Stale Shipments (>7d)",
      icon: Clock,
      items: oversight.staleShipments,
    },
    {
      key: "financeOverduePayments",
      label: "Overdue Payments",
      icon: Landmark,
      items: oversight.financeOverduePayments,
      locked: !oversight.canViewFinanceOversight,
    },
  ];

  const defaultTab =
    views.find((v) => !v.locked && v.items.length > 0)?.key ||
    "incompleteBriefsAndSla";
  const [activeKey, setActiveKey] = useState<OversightTabKey>(defaultTab);
  const activeView = views.find((v) => v.key === activeKey) || views[0];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-col gap-1 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Executive Operational Oversight (7 Action Queues)
          </h3>
          <p className="text-xs text-slate-500">
            Live export exceptions linking directly to owner, next required action, and source record. Post-meeting SLA target: {oversight.followupHours}h.
          </p>
        </div>
        <Link
          href="/app/follow-ups"
          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
        >
          Open SLA &amp; Follow-Ups
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 7 Actionable View Tabs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {views.map((view) => {
          const Icon = view.icon;
          const isActive = view.key === activeKey;
          return (
            <button
              key={view.key}
              type="button"
              onClick={() => setActiveKey(view.key)}
              className={`flex flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-colors ${
                isActive
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Icon
                  className={`h-4 w-4 ${
                    isActive ? "text-teal-300" : "text-teal-700"
                  }`}
                />
                {view.locked ? (
                  <Lock className="h-3.5 w-3.5 opacity-70" />
                ) : (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      isActive
                        ? "bg-white/20 text-white"
                        : view.items.length > 0
                          ? "bg-amber-100 text-amber-900"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {view.items.length}
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold leading-tight">
                {view.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Queue List */}
      {activeView.locked ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Finance Permission Required:</strong> Overdue payment ledger items and remittance confirmations are strictly restricted to Finance and authorized Administrators.
          </div>
        </div>
      ) : activeView.items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 py-8 text-xs text-slate-500">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>No pending exceptions in {activeView.label}.</span>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {activeView.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70"
            >
              <div className="space-y-0.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{item.title}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      SEVERITY_BADGE[item.severity]
                    }`}
                  >
                    {item.statusBadge}
                  </span>
                  {item.ownerName && (
                    <span className="text-[11px] text-slate-500">
                      Owner: <strong className="text-slate-700">{item.ownerName}</strong>
                    </span>
                  )}
                </div>
                <p className="text-slate-600">{item.subtitle}</p>
                <p className="text-[11px] text-teal-800">
                  <strong>Next Action:</strong> {item.nextAction}
                </p>
              </div>

              <Link
                href={item.href}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800"
              >
                Open Record
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
