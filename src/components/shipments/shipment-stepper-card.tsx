"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Ship,
  History,
  Edit3,
  X,
} from "lucide-react";
import {
  ShipmentMilestoneRecord,
  ShipmentRecord,
} from "@/lib/services/shipments";
import {
  MILESTONE_STATUSES,
  MILESTONE_STATUS_LABELS,
  MilestoneStatus,
  UPDATE_SOURCES,
  UPDATE_SOURCE_LABELS,
  UpdateSource,
} from "@/lib/validation/orders";

interface ShipmentStepperCardProps {
  shipment: ShipmentRecord;
  onShipmentUpdated: (updated: ShipmentRecord) => void;
}

const MILESTONE_COLOR: Record<MilestoneStatus, string> = {
  completed: "border-emerald-300 bg-emerald-50 text-emerald-900",
  delayed: "border-rose-300 bg-rose-50 text-rose-900",
  in_progress: "border-sky-300 bg-sky-50 text-sky-900",
  pending: "border-slate-200 bg-white text-slate-700",
  na: "border-slate-200 bg-slate-100 text-slate-500",
};

const SOURCE_BADGE: Record<UpdateSource, string> = {
  manual: "bg-slate-100 text-slate-700",
  imported: "bg-indigo-50 text-indigo-800",
  external_api: "bg-teal-50 text-teal-800",
};

export function ShipmentStepperCard({
  shipment,
  onShipmentUpdated,
}: ShipmentStepperCardProps) {
  const [editingMilestone, setEditingMilestone] =
    useState<ShipmentMilestoneRecord | null>(null);
  const [status, setStatus] = useState<MilestoneStatus>("pending");
  const [origPlanned, setOrigPlanned] = useState("");
  const [latestEst, setLatestEst] = useState("");
  const [actualDate, setActualDate] = useState("");
  const [delayReason, setDelayReason] = useState("");
  const [responsibleParty, setResponsibleParty] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [updateSource, setUpdateSource] = useState<UpdateSource>("manual");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  function openEditor(m: ShipmentMilestoneRecord) {
    setEditingMilestone(m);
    setStatus(m.status);
    setOrigPlanned(m.originalPlannedDate || "");
    setLatestEst(m.latestEstimatedDate || "");
    setActualDate(m.actualDate || "");
    setDelayReason(m.delayReason || "");
    setResponsibleParty(m.responsibleParty || "");
    setNextAction(m.nextAction || "");
    setUpdateSource(m.updateSource);
    setNote("");
    setError(null);
  }

  async function handleSaveMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMilestone) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/shipments/${shipment.id}/milestones/${editingMilestone.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status,
            original_planned_date: origPlanned || null,
            latest_estimated_date: latestEst || null,
            actual_date: actualDate || null,
            delay_reason: delayReason || null,
            responsible_party: responsibleParty || null,
            next_action: nextAction || null,
            update_source: updateSource,
            note: note || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update milestone");
        setSaving(false);
        return;
      }
      onShipmentUpdated(json.data.shipment);
      setEditingMilestone(null);
    } catch {
      setError("Network error updating milestone");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Ship className="h-4 w-4 text-teal-700" />
            <span className="font-mono text-sm font-bold text-slate-900">
              {shipment.shipmentNumber}
            </span>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
              {shipment.transportMode}
            </span>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
              {shipment.shipmentStatusLabel}
            </span>
            {shipment.isStaleUpdate && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                <AlertTriangle className="h-3 w-3" />
                Stale (&gt;7d)
              </span>
            )}
          </div>
          <div className="text-xs text-slate-600">
            Order:{" "}
            <Link
              href={`/app/orders/${shipment.orderId}`}
              className="font-mono font-semibold text-teal-700 hover:underline"
            >
              {shipment.orderNumber || "View Order"}
            </Link>
            {shipment.originPort || shipment.destinationPort ? (
              <>
                {" · "}
                {shipment.originPort || "Origin TBD"} →{" "}
                {shipment.destinationPort || "Destination TBD"}
              </>
            ) : null}
            {shipment.carrierName ? ` · Carrier: ${shipment.carrierName}` : ""}
            {shipment.bookingOrBlNumber ? ` · BL/AWB: ${shipment.bookingOrBlNumber}` : ""}
          </div>
        </div>

        <div className="text-xs text-slate-500 tabular-nums sm:text-right">
          <div>
            Planned ETD/ETA: {shipment.originalPlannedEtd || "—"} →{" "}
            {shipment.originalPlannedEta || "—"}
          </div>
          {shipment.allocatedLines.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1 sm:justify-end">
              {shipment.allocatedLines.map((l, idx) => (
                <span
                  key={`${l.orderLineItemId}-${idx}`}
                  className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                >
                  {l.productName}: {l.allocatedQty} {l.unit}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Milestone Stepper Grid */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shipment.milestones.map((m, idx) => (
          <div
            key={m.id}
            className={`rounded-lg border p-3 text-xs space-y-2 ${MILESTONE_COLOR[m.status]}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold">
                <span className="me-1.5 text-[11px] opacity-70">#{idx + 1}</span>
                {m.label}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${SOURCE_BADGE[m.updateSource]}`}
                >
                  {m.updateSourceLabel}
                </span>
                <button
                  type="button"
                  onClick={() => openEditor(m)}
                  className="rounded border border-current/20 bg-white/80 p-1 hover:bg-white"
                  title="Update Milestone Dates & Status"
                >
                  <Edit3 className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
              <div>
                <span className="block opacity-70">Orig Planned</span>
                <span className="font-semibold">
                  {m.originalPlannedDate || "—"}
                </span>
              </div>
              <div>
                <span className="block opacity-70">Latest Est.</span>
                <span className="font-semibold">
                  {m.latestEstimatedDate || "—"}
                </span>
              </div>
              <div>
                <span className="block opacity-70">Actual</span>
                <span className="font-semibold">{m.actualDate || "—"}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] opacity-85">
              <span className="inline-flex items-center gap-1 font-medium">
                {m.status === "completed" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : m.status === "delayed" ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                {m.statusLabel}
              </span>
              {m.responsibleParty && <span>Owner: {m.responsibleParty}</span>}
            </div>

            {m.delayReason && (
              <div className="rounded bg-white/70 px-2 py-1 text-[11px]">
                <strong>Delay:</strong> {m.delayReason}
              </div>
            )}
            {m.nextAction && (
              <div className="text-[11px] opacity-90">
                <strong>Next:</strong> {m.nextAction}
              </div>
            )}

            {m.history.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedHistoryId((prev) => (prev === m.id ? null : m.id))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium underline opacity-80 hover:opacity-100"
                >
                  <History className="h-3 w-3" />
                  History ({m.history.length})
                </button>
                {expandedHistoryId === m.id && (
                  <div className="mt-1.5 space-y-1 rounded bg-white/90 p-2 text-[10px] text-slate-700">
                    {m.history.map((h) => (
                      <div key={h.id} className="border-b border-slate-100 pb-1 last:border-0">
                        <div>
                          <strong>{h.newStatus || h.previousStatus}</strong>{" "}
                          {h.newEstimatedDate ? `• Est: ${h.newEstimatedDate}` : ""}{" "}
                          {h.newActualDate ? `• Act: ${h.newActualDate}` : ""}
                        </div>
                        {h.delayReason && <div>Reason: {h.delayReason}</div>}
                        <div className="opacity-70">
                          {h.updateSource} • {h.updaterName || "User"} •{" "}
                          {h.createdAt.slice(0, 10)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Milestone Update Modal */}
      {editingMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Update Milestone: {editingMilestone.label}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMilestone(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMilestone} className="mt-4 space-y-3">
              {error && (
                <div className="rounded bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {MILESTONE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {MILESTONE_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Update Source
                  </label>
                  <select
                    value={updateSource}
                    onChange={(e) => setUpdateSource(e.target.value as UpdateSource)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {UPDATE_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {UPDATE_SOURCE_LABELS[src]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Original Planned {editingMilestone.originalPlannedDate ? "(Locked)" : ""}
                  </label>
                  <input
                    type="date"
                    disabled={Boolean(editingMilestone.originalPlannedDate)}
                    value={origPlanned}
                    onChange={(e) => setOrigPlanned(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Latest Estimate
                  </label>
                  <input
                    type="date"
                    value={latestEst}
                    onChange={(e) => setLatestEst(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Actual Date
                  </label>
                  <input
                    type="date"
                    value={actualDate}
                    onChange={(e) => setActualDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Responsible Party
                  </label>
                  <input
                    type="text"
                    value={responsibleParty}
                    onChange={(e) => setResponsibleParty(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Delay Reason
                  </label>
                  <input
                    type="text"
                    value={delayReason}
                    onChange={(e) => setDelayReason(e.target.value)}
                    placeholder="Port congestion, customs hold..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Next Action
                </label>
                <input
                  type="text"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Audit Note (Appended to immutable history)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMilestone(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save & Log History"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
