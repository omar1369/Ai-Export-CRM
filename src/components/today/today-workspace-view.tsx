"use client";

import * as React from "react";
import Link from "next/link";
import {
  Sun,
  AlertTriangle,
  Clock,
  Mail,
  FileText,
  CheckCircle2,
  ArrowRight,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";

export type TodayItemCategory =
  | "overdue"
  | "due_today"
  | "waiting_reply"
  | "draft"
  | "quote_expiring";

export interface TodayActionItem {
  id: string;
  category: TodayItemCategory;
  title: string;
  subtitle: string;
  badgeText: string;
  href: string;
  dueDateLabel?: string | null;
  taskId?: string;
}

interface TodayWorkspaceViewProps {
  items: TodayActionItem[];
  followupHours: number;
}

const FILTER_TABS: Array<{ key: "all" | TodayItemCategory; label: string }> = [
  { key: "all", label: "All" },
  { key: "due_today", label: "Due Today" },
  { key: "overdue", label: "Overdue" },
  { key: "waiting_reply", label: "Waiting for Reply" },
  { key: "draft", label: "Drafts" },
  { key: "quote_expiring", label: "Quotes Expiring" },
];

export function TodayWorkspaceView({
  items: initialItems,
  followupHours,
}: TodayWorkspaceViewProps) {
  const { dict } = useLocale();
  const [items, setItems] = React.useState<TodayActionItem[]>(initialItems);
  const [activeFilter, setActiveFilter] = React.useState<"all" | TodayItemCategory>("all");
  const [completingId, setCompletingId] = React.useState<string | null>(null);

  const filterLabels: Record<"all" | TodayItemCategory, string> = {
    all: dict.today.all,
    due_today: dict.today.dueToday,
    overdue: dict.today.overdue,
    waiting_reply: dict.today.waitingReply,
    draft: dict.today.drafts,
    quote_expiring: dict.today.quotesExpiring,
  };

  const countByCategory = React.useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const item of items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [items]);

  const filteredItems =
    activeFilter === "all"
      ? items
      : items.filter((item) => item.category === activeFilter);

  const handleCompleteTask = async (taskId: string) => {
    setCompletingId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.taskId !== taskId));
      }
    } finally {
      setCompletingId(null);
    }
  };

  const getCategoryIcon = (category: TodayItemCategory) => {
    switch (category) {
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-danger shrink-0" />;
      case "due_today":
        return <Sun className="h-4 w-4 text-warning shrink-0" />;
      case "waiting_reply":
        return <Clock className="h-4 w-4 text-primary shrink-0" />;
      case "draft":
        return <Mail className="h-4 w-4 text-primary shrink-0" />;
      case "quote_expiring":
        return <FileText className="h-4 w-4 text-warning shrink-0" />;
    }
  };

  const getBadgeVariant = (
    category: TodayItemCategory
  ): "danger" | "warning" | "info" | "outline" => {
    if (category === "overdue") return "danger";
    if (category === "due_today" || category === "quote_expiring") return "warning";
    if (category === "draft") return "info";
    return "outline";
  };

  return (
    <div className="space-y-6">
      {/* Header — One Primary Green Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
            <Sun className="h-6 w-6 text-primary" />
            {dict.today.title}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {dict.today.subtitle} {dict.today.followUpTarget}: <strong>{followupHours}h</strong>.
          </p>
        </div>

        <Link href="/app/capture/new">
          <Button className="gap-1.5 font-semibold">
            <Camera className="h-4 w-4" />
            {dict.topbar.captureLead}
          </Button>
        </Link>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const count = countByCategory[tab.key] || 0;
          const isActive = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors border ${
                isActive
                  ? "bg-primary text-primary-foreground border-primary font-semibold"
                  : "bg-surface text-text-secondary border-border hover:bg-surface-muted hover:text-text-primary"
              }`}
            >
              <span>{filterLabels[tab.key]}</span>
              <span
                className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] tabular-nums ${
                  isActive
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-surface-muted text-text-muted"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Prioritized List */}
      <Card className="border-border bg-surface divide-y divide-border overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-success" />}
              title={dict.today.caughtUpTitle}
              description={dict.today.caughtUpDescription}
            />
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-surface-subtle/70 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5">{getCategoryIcon(item.category)}</div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={item.href}
                      className="text-sm font-semibold text-text-primary hover:text-primary truncate"
                    >
                      {item.title}
                    </Link>
                    <Badge variant={getBadgeVariant(item.category)} className="text-[10px]">
                      {item.badgeText}
                    </Badge>
                  </div>
                  <p className="text-xs text-text-secondary line-clamp-1">
                    {item.subtitle}
                  </p>
                  {item.dueDateLabel && (
                    <p className="text-[11px] text-text-muted tabular-nums">
                      {item.dueDateLabel}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.taskId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={completingId === item.taskId}
                    onClick={() => handleCompleteTask(item.taskId!)}
                    className="text-xs gap-1"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    {completingId === item.taskId ? dict.common.saving : dict.today.done}
                  </Button>
                )}
                <Link href={item.href}>
                  <Button variant="ghost" size="sm" className="text-xs gap-1">
                    {dict.today.open}
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Button>
                </Link>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
