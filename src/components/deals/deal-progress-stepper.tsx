"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

export interface DealProgressStepperProps {
  hasBrief: boolean;
  briefComplete: boolean;
  hasSample: boolean;
  hasQuote: boolean;
  hasApprovedQuote: boolean;
  hasOrder: boolean;
  isShipped: boolean;
  isPaid: boolean;
}

interface StepDef {
  key: string;
  label: string;
  done: boolean;
  active: boolean;
}

/**
 * Simple horizontal export lifecycle visual: Brief → Sample → Quote → Order → Shipped → Paid.
 * Derived deterministically from real deal sub-records (never fabricated).
 */
export function DealProgressStepper({
  hasBrief,
  briefComplete,
  hasSample,
  hasQuote,
  hasApprovedQuote,
  hasOrder,
  isShipped,
  isPaid,
}: DealProgressStepperProps) {
  const { dict } = useLocale();
  const rawSteps = [
    { key: "brief", label: dict.dashboard.dealStepper.brief, done: briefComplete, started: hasBrief },
    { key: "sample", label: dict.dashboard.dealStepper.sample, done: hasSample, started: hasSample },
    { key: "quote", label: dict.dashboard.dealStepper.quote, done: hasApprovedQuote, started: hasQuote },
    { key: "order", label: dict.dashboard.dealStepper.order, done: hasOrder, started: hasOrder },
    { key: "shipped", label: dict.dashboard.dealStepper.shipped, done: isShipped, started: isShipped },
    { key: "paid", label: dict.dashboard.dealStepper.paid, done: isPaid, started: isPaid },
  ];

  const firstIncompleteIndex = rawSteps.findIndex((s) => !s.done);
  const steps: StepDef[] = rawSteps.map((s, idx) => ({
    key: s.key,
    label: s.label,
    done: s.done,
    active: idx === firstIncompleteIndex || (s.started && !s.done),
  }));

  return (
    <div
      aria-label="Export deal progress"
      className="rounded-card border border-border bg-surface px-4 py-3 overflow-x-auto"
    >
      <ol className="flex items-center justify-between gap-2 min-w-[460px]">
        {steps.map((step, idx) => (
          <li key={step.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold border transition-colors",
                  step.done
                    ? "bg-primary border-primary text-primary-foreground"
                    : step.active
                    ? "bg-primary/10 border-primary text-primary"
                    : "bg-surface-muted border-border text-text-muted"
                )}
              >
                {step.done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <span
                className={cn(
                  "text-xs font-medium",
                  step.done || step.active ? "text-text-primary font-semibold" : "text-text-muted"
                )}
              >
                {step.label}
              </span>
            </div>

            {idx < steps.length - 1 && (
              <div
                aria-hidden="true"
                className={cn(
                  "h-0.5 flex-1 mx-3 rounded-full",
                  step.done ? "bg-primary" : "bg-border"
                )}
              />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
