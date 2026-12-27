import { z } from "zod";

export const PILOT_METRIC_KEYS = [
  "first_reply_hours",
  "quote_turnaround_hours",
  "followups_within_3d_pct",
  "quote_win_rate_pct",
  "weekly_active_reps_pct",
] as const;

export type PilotMetricKey = (typeof PILOT_METRIC_KEYS)[number];

export const PILOT_METRIC_DEFINITIONS: Record<
  PilotMetricKey,
  { label: string; unit: string; direction: "lower_better" | "higher_better" }
> = {
  first_reply_hours: {
    label: "First reply to buyer inquiry",
    unit: "hours",
    direction: "lower_better",
  },
  quote_turnaround_hours: {
    label: "Time to send a quote",
    unit: "hours",
    direction: "lower_better",
  },
  followups_within_3d_pct: {
    label: "Quotes followed up within 3 days",
    unit: "%",
    direction: "higher_better",
  },
  quote_win_rate_pct: {
    label: "Quote win rate",
    unit: "%",
    direction: "higher_better",
  },
  weekly_active_reps_pct: {
    label: "Weekly active team members",
    unit: "%",
    direction: "higher_better",
  },
};

export const CreateTradeEventSchema = z.object({
  name: z.string().trim().min(2, "Event name is required").max(160),
  location: z.string().trim().max(160).nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  budget_cost: z.coerce.number().nonnegative().nullable().optional(),
  currency_code: z.string().trim().length(3).default("USD"),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const UpsertPilotTargetSchema = z.object({
  metric_key: z.enum(PILOT_METRIC_KEYS),
  baseline_value: z.union([z.coerce.number().nonnegative(), z.null()]).optional(),
  target_value: z.union([z.coerce.number().nonnegative(), z.null()]).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});
