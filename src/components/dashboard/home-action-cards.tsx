"use client";

import Link from "next/link";
import {
  CalendarCheck2,
  FileText,
  Ship,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/components/i18n/locale-provider";
import { formatLocalizedNumber } from "@/lib/i18n";

interface HomeActionCardsProps {
  followUpsDueCount: number;
  quotesWaitingCount: number;
  shipmentsMovedCount: number;
  hasDeals: boolean;
}

/**
 * Calm top-of-Home action trio answering "What do I do now?"
 * Shows a compact Getting-Started link when a workspace has no deals yet.
 */
export function HomeActionCards({
  followUpsDueCount,
  quotesWaitingCount,
  shipmentsMovedCount,
  hasDeals,
}: HomeActionCardsProps) {
  const { locale, dict } = useLocale();

  const cards = [
    {
      key: "followups",
      title: dict.dashboard.homeCards.followUpsDueTitle,
      subtitle: dict.dashboard.homeCards.followUpsDueSubtitle,
      count: followUpsDueCount,
      icon: CalendarCheck2,
      href: "/app/today",
      tone: followUpsDueCount > 0 ? "text-warning" : "text-primary",
    },
    {
      key: "quotes",
      title: dict.dashboard.homeCards.quotesWaitingTitle,
      subtitle: dict.dashboard.homeCards.quotesWaitingSubtitle,
      count: quotesWaitingCount,
      icon: FileText,
      href: "/app/quotations",
      tone: quotesWaitingCount > 0 ? "text-primary" : "text-text-muted",
    },
    {
      key: "shipments",
      title: dict.dashboard.homeCards.shipmentsMovedTitle,
      subtitle: dict.dashboard.homeCards.shipmentsMovedSubtitle,
      count: shipmentsMovedCount,
      icon: Ship,
      href: "/app/shipments",
      tone: shipmentsMovedCount > 0 ? "text-primary" : "text-text-muted",
    },
  ];

  return (
    <div className="space-y-4">
      {!hasDeals && (
        <Card className="p-4 border-primary/25 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                {dict.dashboard.homeCards.gettingStartedTitle}
              </h3>
              <p className="text-xs text-text-secondary">
                {dict.dashboard.homeCards.gettingStartedSubtitle}
              </p>
            </div>
          </div>
          <Link
            href="/app/help"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
          >
            {dict.dashboard.homeCards.openChecklist}
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.key} href={card.href} prefetch={false} className="group block">
              <Card className="p-5 h-full border-border bg-surface hover:border-primary/40 transition-colors flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-control bg-surface-muted">
                    <Icon className={`h-4.5 w-4.5 ${card.tone}`} />
                  </div>
                  <span className="text-2xl font-bold text-text-primary tabular-nums">
                    {formatLocalizedNumber(card.count, locale)}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-text-primary group-hover:text-primary transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">{card.subtitle}</p>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
