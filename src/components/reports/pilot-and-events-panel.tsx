"use client";

import { useState } from "react";
import { Target, Calendar, Plus, Save, CheckCircle2, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { PilotScorecardRow, TradeEventRoiRow } from "@/lib/services/pilot-events";
import type { PilotMetricKey } from "@/lib/validation/pilot-events";

interface PilotAndEventsPanelProps {
  initialScorecard: PilotScorecardRow[];
  initialEvents: TradeEventRoiRow[];
  canManage: boolean;
}

export function PilotAndEventsPanel({
  initialScorecard,
  initialEvents,
  canManage,
}: PilotAndEventsPanelProps) {
  const [scorecard, setScorecard] = useState<PilotScorecardRow[]>(initialScorecard);
  const [events, setEvents] = useState<TradeEventRoiRow[]>(initialEvents);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [editingKey, setEditingKey] = useState<PilotMetricKey | null>(null);
  const [baseDraft, setBaseDraft] = useState("");
  const [targetDraft, setTargetDraft] = useState("");

  const [showEventForm, setShowEventForm] = useState(false);
  const [evName, setEvName] = useState("");
  const [evLocation, setEvLocation] = useState("");
  const [evCost, setEvCost] = useState("");
  const [evCurrency, setEvCurrency] = useState("USD");
  const [savingEv, setSavingEv] = useState(false);

  async function saveTarget(metricKey: PilotMetricKey) {
    setNotice(null);
    const res = await fetch("/api/pilot-scorecard", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        metric_key: metricKey,
        baseline_value: baseDraft.trim() === "" ? null : Number(baseDraft),
        target_value: targetDraft.trim() === "" ? null : Number(targetDraft),
      }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setNotice({ type: "err", text: json.error || "Failed to save pilot target." });
      return;
    }
    const refreshed = await fetch("/api/pilot-scorecard");
    const rJson = await refreshed.json();
    if (refreshed.ok && rJson.data?.rows) {
      setScorecard(rJson.data.rows);
    }
    setEditingKey(null);
    setNotice({ type: "ok", text: "Pilot target updated." });
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setSavingEv(true);
    setNotice(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: evName.trim(),
          location: evLocation.trim() || null,
          budget_cost: evCost.trim() === "" ? null : Number(evCost),
          currency_code: evCurrency,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: json.error || "Failed to add trade event." });
        return;
      }
      const listRes = await fetch("/api/events");
      const listJson = await listRes.json();
      if (listRes.ok && listJson.data?.events) {
        setEvents(listJson.data.events);
      }
      setEvName("");
      setEvLocation("");
      setEvCost("");
      setShowEventForm(false);
      setNotice({ type: "ok", text: "Trade event added." });
    } finally {
      setSavingEv(false);
    }
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs ${
            notice.type === "err"
              ? "border-danger/30 bg-danger/10 text-danger"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Pilot Scorecard */}
      <Card className="overflow-hidden border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-text-primary">
                Pilot Success Scorecard
              </h2>
              <p className="text-[11px] text-text-muted">
                Compares agreed baselines and targets against verified CRM data (shows &ldquo;Insufficient data&rdquo; when timestamps are not yet captured).
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-surface-muted/50 text-[10px] uppercase text-text-muted">
              <tr>
                <th className="px-4 py-2.5 text-start">Metric</th>
                <th className="px-4 py-2.5 text-end">Baseline</th>
                <th className="px-4 py-2.5 text-end">Target</th>
                <th className="px-4 py-2.5 text-end">Actual</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                {canManage && <th className="px-4 py-2.5 text-end">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scorecard.map((row) => {
                const isEditing = editingKey === row.metricKey;
                const fmt = (v: number | null) =>
                  v === null ? "—" : row.unit === "%" ? `${v}%` : `${v} ${row.unit}`;
                return (
                  <tr key={row.metricKey}>
                    <td className="px-4 py-2.5 font-medium text-text-primary">
                      {row.label}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums text-text-secondary">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.1"
                          value={baseDraft}
                          onChange={(e) => setBaseDraft(e.target.value)}
                          className="w-20 rounded border border-border px-1.5 py-0.5 text-end text-xs"
                        />
                      ) : (
                        fmt(row.baselineValue)
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums text-text-primary font-semibold">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.1"
                          value={targetDraft}
                          onChange={(e) => setTargetDraft(e.target.value)}
                          className="w-20 rounded border border-border px-1.5 py-0.5 text-end text-xs"
                        />
                      ) : (
                        fmt(row.targetValue)
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums text-text-primary">
                      {row.actualValue !== null ? (
                        fmt(row.actualValue)
                      ) : (
                        <span className="text-[11px] text-text-muted italic">
                          Insufficient data
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      {row.targetMet === true ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Met
                        </span>
                      ) : row.targetMet === false ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <AlertCircle className="h-3 w-3" /> Below Target
                        </span>
                      ) : (
                        <span className="text-[11px] text-text-muted">—</span>
                      )}
                    </td>
                    {canManage && (
                      <td className="px-4 py-2.5 text-end">
                        {isEditing ? (
                          <button
                            type="button"
                            onClick={() => saveTarget(row.metricKey)}
                            className="inline-flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground"
                          >
                            <Save className="h-3 w-3" /> Save
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKey(row.metricKey);
                              setBaseDraft(row.baselineValue !== null ? String(row.baselineValue) : "");
                              setTargetDraft(row.targetValue !== null ? String(row.targetValue) : "");
                            }}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            Edit
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Trade-Fair ROI Attribution */}
      <Card className="overflow-hidden border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-text-primary">
                Trade-Fair ROI Attribution
              </h2>
              <p className="text-[11px] text-text-muted">
                Contacts matched by event tag or exhibition name; order totals kept strictly separated per currency.
              </p>
            </div>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowEventForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-muted"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Event
            </button>
          )}
        </div>

        {showEventForm && (
          <form onSubmit={handleCreateEvent} className="grid grid-cols-1 gap-3 border-b border-border bg-surface-muted/30 p-4 sm:grid-cols-5 text-xs">
            <input
              type="text"
              required
              value={evName}
              onChange={(e) => setEvName(e.target.value)}
              placeholder="Event name (e.g. Gulfood 2027)"
              className="rounded border border-border bg-surface px-2.5 py-1.5"
            />
            <input
              type="text"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              placeholder="Location (Dubai, UAE)"
              className="rounded border border-border bg-surface px-2.5 py-1.5"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              value={evCost}
              onChange={(e) => setEvCost(e.target.value)}
              placeholder="Event cost (e.g. 40000)"
              className="rounded border border-border bg-surface px-2.5 py-1.5 tabular-nums"
            />
            <select
              value={evCurrency}
              onChange={(e) => setEvCurrency(e.target.value)}
              className="rounded border border-border bg-surface px-2.5 py-1.5"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="AED">AED</option>
              <option value="SAR">SAR</option>
            </select>
            <button
              type="submit"
              disabled={savingEv}
              className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {savingEv ? "Saving..." : "Save Event"}
            </button>
          </form>
        )}

        {events.length === 0 ? (
          <p className="p-6 text-center text-xs text-text-muted">
            No trade fairs logged yet. Add an event such as Gulfood 2027 to track contacts, quotes, orders, and cost coverage.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-muted/50 text-[10px] uppercase text-text-muted">
                <tr>
                  <th className="px-4 py-2.5 text-start">Event</th>
                  <th className="px-4 py-2.5 text-end">Cost</th>
                  <th className="px-4 py-2.5 text-end">Contacts</th>
                  <th className="px-4 py-2.5 text-end">Quotes</th>
                  <th className="px-4 py-2.5 text-end">Orders</th>
                  <th className="px-4 py-2.5 text-end">Order Value</th>
                  <th className="px-4 py-2.5 text-end">Cost Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-text-primary">{ev.name}</div>
                      {ev.location && <div className="text-[11px] text-text-muted">{ev.location}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums text-text-secondary">
                      {ev.budgetCost !== null
                        ? `${ev.currencyCode} ${ev.budgetCost.toLocaleString("en-US")}`
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums">{ev.contactsCount}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums">{ev.quotesCount}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums">{ev.ordersCount}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums font-semibold">
                      {ev.orderTotalsByCurrency.length > 0
                        ? ev.orderTotalsByCurrency
                            .map((b) => `${b.currencyCode} ${b.amount.toLocaleString("en-US")}`)
                            .join(" · ")
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums">
                      {ev.costCoveragePct !== null ? `${ev.costCoveragePct}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
