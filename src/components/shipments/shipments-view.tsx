"use client";

import { useState } from "react";
import Link from "next/link";
import { Ship, Plus, Settings2, X } from "lucide-react";
import {
  Role,
  MemberPermissions,
  canApproveQuotations,
} from "@/lib/auth/permissions";
import {
  MilestoneTemplateRecord,
  ShipmentRecord,
} from "@/lib/services/shipments";
import {
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_LABELS,
  ShipmentStatus,
  TRANSPORT_MODES,
  TransportMode,
} from "@/lib/validation/orders";
import { ShipmentStepperCard } from "@/components/shipments/shipment-stepper-card";

interface ShipmentsViewProps {
  initialShipments: ShipmentRecord[];
  initialTemplates: MilestoneTemplateRecord[];
  currentUserRole: Role;
  currentUserPermissions: MemberPermissions;
}

export function ShipmentsView({
  initialShipments,
  initialTemplates,
  currentUserRole,
  currentUserPermissions,
}: ShipmentsViewProps) {
  const canManageTemplates = canApproveQuotations(
    currentUserRole,
    currentUserPermissions
  );

  const [shipments, setShipments] = useState<ShipmentRecord[]>(initialShipments);
  const [templates, setTemplates] =
    useState<MilestoneTemplateRecord[]>(initialTemplates);
  const [statusFilter, setStatusFilter] = useState("all");
  const [showTemplates, setShowTemplates] = useState(false);

  // Create Template Modal
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplMode, setTplMode] = useState<TransportMode>("sea");
  const [tplStepsText, setTplStepsText] = useState(
    "Ready at factory\nDispatched from factory\nArrived at terminal / port\nLoaded / departed\nArrived at destination\nDelivered"
  );
  const [savingTpl, setSavingTpl] = useState(false);

  const filtered = shipments.filter(
    (s) => statusFilter === "all" || s.shipmentStatus === statusFilter
  );

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    const lines = tplStepsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    setSavingTpl(true);
    try {
      const res = await fetch("/api/shipment-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tplName,
          transport_mode: tplMode,
          steps: lines.map((label, idx) => ({
            key: `step_${idx + 1}_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 30)}`,
            label,
          })),
        }),
      });
      const json = await res.json();
      if (res.ok && json.data?.template) {
        setTemplates((prev) => [json.data.template, ...prev]);
        setShowTemplateModal(false);
        setTplName("");
      }
    } finally {
      setSavingTpl(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Configurable Shipment Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track export milestones with locked Original Planned dates, latest estimates, actual arrivals, delay reasons, update source badges, and audit logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="h-4 w-4 text-teal-700" />
            Templates ({templates.length})
          </button>
          {canManageTemplates && (
            <button
              type="button"
              onClick={() => setShowTemplateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              New Milestone Template
            </button>
          )}
        </div>
      </div>

      {showTemplates && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Tenant Shipment Milestone Templates
          </h2>
          {templates.length === 0 ? (
            <p className="text-xs text-slate-500">
              Using universal 6-step export milestone flow by default. Managers and Admins can add mode-specific templates (Sea, Air, Land, Courier).
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => (
                <div key={t.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{t.name}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 uppercase">
                      {t.transportMode}
                    </span>
                  </div>
                  <ol className="mt-2 list-inside list-decimal space-y-0.5 text-slate-600">
                    {t.steps.map((s) => (
                      <li key={s.key}>{s.label}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", ...SHIPMENT_STATUSES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              statusFilter === st
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {st === "all" ? "All" : SHIPMENT_STATUS_LABELS[st as ShipmentStatus]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Ship className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No shipments match this filter
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Open an order in{" "}
            <Link href="/app/orders" className="font-semibold text-teal-700 underline">
              Export Orders
            </Link>{" "}
            and allocate quantities to dispatch a partial or full shipment.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((s) => (
            <ShipmentStepperCard
              key={s.id}
              shipment={s}
              onShipmentUpdated={(updated) =>
                setShipments((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                )
              }
            />
          ))}
        </div>
      )}

      {/* New Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                Create Shipment Milestone Template
              </h2>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTemplate} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Template Name *
                </label>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Air Freight Express 5-Step"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Transport Mode
                </label>
                <select
                  value={tplMode}
                  onChange={(e) => setTplMode(e.target.value as TransportMode)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm capitalize"
                >
                  {TRANSPORT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Ordered Milestone Steps (1 per line) *
                </label>
                <textarea
                  rows={6}
                  required
                  value={tplStepsText}
                  onChange={(e) => setTplStepsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTpl}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingTpl ? "Saving..." : "Save Template"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
