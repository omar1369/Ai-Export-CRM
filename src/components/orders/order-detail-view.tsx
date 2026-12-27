"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Ship,
  Plus,
  ExternalLink,
  FileDown,
  Printer,
  X,
} from "lucide-react";
import { ExportDocumentsChecklist } from "@/components/orders/export-documents-checklist";
import type { OrderDocumentRecord } from "@/lib/services/export-documents";
import {
  Role,
  MemberPermissions,
  canConfirmPayments,
  canViewInternalCosts,
} from "@/lib/auth/permissions";
import { OrderDetail } from "@/lib/services/orders";
import {
  MilestoneTemplateRecord,
  ShipmentRecord,
} from "@/lib/services/shipments";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
  PAYMENT_SUMMARY_STATUSES,
  PaymentSummaryStatus,
  TRANSPORT_MODES,
  TransportMode,
} from "@/lib/validation/orders";
import { ShipmentStepperCard } from "@/components/shipments/shipment-stepper-card";

interface OrderDetailViewProps {
  initialOrder: OrderDetail;
  initialShipments: ShipmentRecord[];
  initialDocuments?: OrderDocumentRecord[];
  templates: MilestoneTemplateRecord[];
  currentUserRole: Role;
  currentUserPermissions: MemberPermissions;
}

export function OrderDetailView({
  initialOrder,
  initialShipments,
  initialDocuments = [],
  templates,
  currentUserRole,
  currentUserPermissions,
}: OrderDetailViewProps) {
  const canPayConfirm = canConfirmPayments(currentUserRole, currentUserPermissions);
  const canViewCosts = canViewInternalCosts(currentUserRole, currentUserPermissions);

  const [order, setOrder] = useState<OrderDetail>(initialOrder);
  const [shipments, setShipments] = useState<ShipmentRecord[]>(initialShipments);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>(initialOrder.orderStatus);
  const [paymentStatus, setPaymentStatus] = useState<PaymentSummaryStatus>(
    initialOrder.paymentSummaryStatus
  );
  const [poRef, setPoRef] = useState(initialOrder.customerPoRef || "");
  const [prodDate, setProdDate] = useState(initialOrder.confirmedProductionDate || "");
  const [dispatchDate, setDispatchDate] = useState(
    initialOrder.confirmedDispatchDate || ""
  );
  const [nextAction, setNextAction] = useState(initialOrder.nextAction || "");
  const [savingOrder, setSavingOrder] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Create Partial/Full Shipment Modal
  const [showShipModal, setShowShipModal] = useState(false);
  const [transportMode, setTransportMode] = useState<TransportMode>("sea");
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [carrierName, setCarrierName] = useState("");
  const [bookingNumber, setBookingNumber] = useState("");
  const [originPort, setOriginPort] = useState("");
  const [destPort, setDestPort] = useState(order.namedPlace || "");
  const [plannedEtd, setPlannedEtd] = useState("");
  const [plannedEta, setPlannedEta] = useState("");
  const [allocations, setAllocations] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const l of initialOrder.lines) {
      map[l.id] = String(l.remainingQty);
    }
    return map;
  });
  const [creatingShip, setCreatingShip] = useState(false);

  const unshippedLines = order.lines.filter((l) => l.remainingQty > 0);

  async function handleSaveOrder() {
    setSavingOrder(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_status: orderStatus,
          payment_summary_status: canPayConfirm ? paymentStatus : undefined,
          customer_po_ref: poRef || null,
          confirmed_production_date: prodDate || null,
          confirmed_dispatch_date: dispatchDate || null,
          next_action: nextAction || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to update order" });
        return;
      }
      setOrder(json.data.order);
      setBanner({ type: "success", text: "Order updated cleanly." });
    } catch {
      setBanner({ type: "error", text: "Network error updating order" });
    } finally {
      setSavingOrder(false);
    }
  }

  async function handleCreateShipment(e: React.FormEvent) {
    e.preventDefault();
    const chosen = order.lines
      .map((l) => ({
        order_line_item_id: l.id,
        allocated_qty: Number(allocations[l.id] || 0),
      }))
      .filter((a) => a.allocated_qty > 0);

    if (chosen.length === 0) {
      setBanner({ type: "error", text: "Allocate quantity > 0 for at least one SKU." });
      return;
    }

    setCreatingShip(true);
    setBanner(null);
    try {
      const res = await fetch("/api/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: order.id,
          template_id: templateId || null,
          transport_mode: transportMode,
          carrier_name: carrierName || null,
          booking_or_bl_number: bookingNumber || null,
          origin_port: originPort || null,
          destination_port: destPort || null,
          original_planned_etd: plannedEtd || null,
          original_planned_eta: plannedEta || null,
          allocations: chosen,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to dispatch shipment" });
        setCreatingShip(false);
        return;
      }

      setShipments((prev) => [json.data.shipment, ...prev]);
      const refreshedRes = await fetch(`/api/orders/${order.id}`);
      const refreshedJson = await refreshedRes.json();
      if (refreshedRes.ok && refreshedJson.data?.order) {
        setOrder(refreshedJson.data.order);
        const nextAlloc: Record<string, string> = {};
        for (const l of refreshedJson.data.order.lines) {
          nextAlloc[l.id] = String(l.remainingQty);
        }
        setAllocations(nextAlloc);
      }

      setShowShipModal(false);
      setBanner({
        type: "success",
        text: `Created shipment ${json.data.shipment.shipmentNumber} and updated partial fulfillment progress.`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error creating shipment" });
    } finally {
      setCreatingShip(false);
    }
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link
              href="/app/orders"
              className="inline-flex items-center gap-1 hover:text-teal-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Orders
            </Link>
            <span>/</span>
            <Link
              href={`/app/deals/${order.dealId}`}
              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
            >
              {order.dealName || "Opportunity Workspace"}
              <ExternalLink className="h-3 w-3" />
            </Link>
            {order.quotationId && (
              <>
                <span>/</span>
                <Link
                  href={`/app/quotations/${order.quotationId}`}
                  className="font-medium text-slate-600 hover:text-teal-700 hover:underline"
                >
                  {order.quoteNumber} (v{order.quotationVersion})
                </Link>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-bold text-slate-900">
              {order.orderNumber}
            </h1>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-0.5 text-xs font-semibold text-teal-800">
              {order.orderStatusLabel}
            </span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-semibold text-amber-800">
              Shipment: {order.shipmentSummaryLabel}
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-0.5 text-xs font-semibold capitalize text-slate-700">
              Payment: {order.paymentSummaryStatus}
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Total: <strong>{order.currencyCode} {order.totalAmount.toLocaleString()}</strong>{" "}
            · {order.incoterm} {order.namedPlace ? `(${order.namedPlace})` : ""} · Buyer:{" "}
            {order.companyName || order.contactName || "TBD"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/orders/${order.id}/proforma`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileDown className="h-3.5 w-3.5 text-teal-700" />
            Proforma PDF
          </a>
          <Link
            href={`/app/orders/${order.id}/proforma/print?lang=bilingual`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5 text-teal-700" />
            EN / عربي Print
          </Link>
          <button
            type="button"
            disabled={unshippedLines.length === 0}
            onClick={() => setShowShipModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Partial / Full Shipment
          </button>
          <button
            type="button"
            disabled={savingOrder}
            onClick={handleSaveOrder}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {savingOrder ? "Saving..." : "Save Order"}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            banner.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Independent Status & Schedule Strip */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-3 lg:grid-cols-6">
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Order Status
          </label>
          <select
            value={orderStatus}
            onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
          >
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Payment Status {canPayConfirm ? "" : "(Finance Lock)"}
          </label>
          <select
            disabled={!canPayConfirm}
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as PaymentSummaryStatus)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium capitalize disabled:bg-slate-100"
          >
            {PAYMENT_SUMMARY_STATUSES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Customer PO Ref
          </label>
          <input
            type="text"
            value={poRef}
            onChange={(e) => setPoRef(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Confirmed Production
          </label>
          <input
            type="date"
            value={prodDate}
            onChange={(e) => setProdDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Confirmed Dispatch
          </label>
          <input
            type="date"
            value={dispatchDate}
            onChange={(e) => setDispatchDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Next Action
          </label>
          <input
            type="text"
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            placeholder="Inspect cartons..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Multi-Line Fulfillment & Partial Shipment Split Progress */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Order Line Items &amp; Partial Shipment Allocation
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-white text-left font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">SKU / Product</th>
                <th className="px-4 py-2.5">Ordered</th>
                <th className="px-4 py-2.5">Shipped</th>
                <th className="px-4 py-2.5">Remaining</th>
                <th className="px-4 py-2.5 w-48">Split Progress</th>
                {canViewCosts && (
                  <th className="px-4 py-2.5 text-amber-800">Internal Cost</th>
                )}
                <th className="px-4 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {order.lines.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{l.productName}</div>
                    <div className="text-[11px] text-slate-500">
                      {l.skuCode ? `${l.skuCode} · ` : ""}
                      {l.packagingFormat || "Standard pack"}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {l.orderedQty} {l.unit}
                  </td>
                  <td className="px-4 py-3 font-medium text-teal-700">
                    {l.shippedQty} {l.unit}
                  </td>
                  <td className="px-4 py-3 font-medium text-amber-800">
                    {l.remainingQty} {l.unit}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-teal-600 transition-all"
                          style={{ width: `${l.progressPct}%` }}
                        />
                      </div>
                      <span className="w-9 text-right text-[11px] font-semibold">
                        {l.progressPct}%
                      </span>
                    </div>
                  </td>
                  {canViewCosts && (
                    <td className="px-4 py-3 text-amber-800">
                      {l.internalUnitCost !== null
                        ? `${order.currencyCode} ${l.internalUnitCost.toFixed(2)}`
                        : "—"}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {order.currencyCode} {l.lineTotal.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Linked Shipments & Milestone Steppers */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Ship className="h-4 w-4 text-teal-700" />
            Shipments &amp; Milestone Tracking ({shipments.length})
          </h2>
        </div>

        {shipments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No shipments created yet for this order. Click{" "}
            <strong>Create Partial / Full Shipment</strong> to allocate cartons/containers and initialize the 6-milestone tracker.
          </div>
        ) : (
          <div className="space-y-4">
            {shipments.map((s) => (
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
      </div>

      <ExportDocumentsChecklist
        orderId={order.id}
        orderBuyerName={order.companyName || order.contactName || null}
        orderTotalQty={order.lines.reduce((sum, l) => sum + (Number(l.orderedQty) || 0), 0)}
        initialDocuments={initialDocuments}
      />

      {/* Create Shipment Modal */}
      {showShipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Dispatch / Plan Partial or Full Shipment
              </h2>
              <button
                type="button"
                onClick={() => setShowShipModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateShipment} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Transport Mode
                  </label>
                  <select
                    value={transportMode}
                    onChange={(e) => setTransportMode(e.target.value as TransportMode)}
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
                    Milestone Template
                  </label>
                  <select
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Default 6-Step Export Flow</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.steps.length} steps)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Carrier / Forwarder
                  </label>
                  <input
                    type="text"
                    value={carrierName}
                    onChange={(e) => setCarrierName(e.target.value)}
                    placeholder="Maersk / MSC / DHL Freight"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Booking / B/L / AWB #
                  </label>
                  <input
                    type="text"
                    value={bookingNumber}
                    onChange={(e) => setBookingNumber(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Origin Port / Terminal
                  </label>
                  <input
                    type="text"
                    value={originPort}
                    onChange={(e) => setOriginPort(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Destination Port
                  </label>
                  <input
                    type="text"
                    value={destPort}
                    onChange={(e) => setDestPort(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Original Planned ETD
                  </label>
                  <input
                    type="date"
                    value={plannedEtd}
                    onChange={(e) => setPlannedEtd(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Original Planned ETA
                  </label>
                  <input
                    type="date"
                    value={plannedEta}
                    onChange={(e) => setPlannedEta(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Partial Quantity Allocation Table */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Allocate Quantities for This Shipment
                </h4>
                {unshippedLines.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {l.productName}
                      </span>
                      <span className="ms-2 text-slate-500">
                        (Remaining: {l.remainingQty} {l.unit})
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={l.remainingQty}
                      step="any"
                      value={allocations[l.id] || "0"}
                      onChange={(e) =>
                        setAllocations((prev) => ({
                          ...prev,
                          [l.id]: e.target.value,
                        }))
                      }
                      className="w-28 rounded border border-slate-300 px-2.5 py-1 text-right font-semibold"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShipModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingShip}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creatingShip ? "Creating..." : "Create Shipment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
