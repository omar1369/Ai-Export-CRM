"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Package,
  Plus,
  Search,
  ArrowRight,
  Truck,
  X,
} from "lucide-react";
import { OrderSummary } from "@/lib/services/orders";
import { DealItem } from "@/lib/services/deals";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
  ShipmentSummaryStatus,
} from "@/lib/validation/orders";

interface OrdersListViewProps {
  initialOrders: OrderSummary[];
  deals: DealItem[];
}

const ORDER_BADGE: Record<OrderStatus, string> = {
  draft_order: "bg-slate-100 text-slate-700 border-slate-200",
  confirmed: "bg-teal-50 text-teal-800 border-teal-200",
  in_production: "bg-amber-50 text-amber-800 border-amber-200",
  partially_shipped: "bg-sky-50 text-sky-800 border-sky-200",
  fully_shipped: "bg-emerald-50 text-emerald-800 border-emerald-200",
  closed: "bg-zinc-100 text-zinc-700 border-zinc-200",
  cancelled: "bg-rose-50 text-rose-800 border-rose-200",
};

const SHIPMENT_BADGE: Record<ShipmentSummaryStatus, string> = {
  not_started: "bg-slate-50 text-slate-600 border-slate-200",
  partially_shipped: "bg-amber-50 text-amber-800 border-amber-200",
  fully_shipped: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export function OrdersListView({
  initialOrders,
  deals,
}: OrdersListViewProps) {
  const router = useRouter();
  const [orders] = useState<OrderSummary[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Create Manual Order Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [dealId, setDealId] = useState(deals[0]?.id || "");
  const [poRef, setPoRef] = useState("");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [incoterm, setIncoterm] = useState("FOB");
  const [namedPlace, setNamedPlace] = useState("");
  const [productName, setProductName] = useState("");
  const [skuCode, setSkuCode] = useState("");
  const [orderedQty, setOrderedQty] = useState("100");
  const [unit, setUnit] = useState("cartons");
  const [unitPrice, setUnitPrice] = useState("25");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = orders.filter((o) => {
    const matchesStatus = statusFilter === "all" || o.orderStatus === statusFilter;
    const term = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      o.orderNumber.toLowerCase().includes(term) ||
      (o.customerPoRef || "").toLowerCase().includes(term) ||
      (o.dealName || "").toLowerCase().includes(term) ||
      (o.companyName || "").toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  async function handleCreateManualOrder(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deal_id: dealId,
          customer_po_ref: poRef || null,
          currency_code: currencyCode.toUpperCase(),
          incoterm: incoterm.toUpperCase(),
          named_place: namedPlace || null,
          lines: [
            {
              sku_code: skuCode || null,
              product_name: productName,
              ordered_qty: Number(orderedQty) || 1,
              unit: unit || "cartons",
              unit_price: Number(unitPrice) || 0,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create order");
        setCreating(false);
        return;
      }
      router.push(`/app/orders/${json.data.order.id}`);
    } catch {
      setError("Network error creating order");
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Export Orders
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Multi-line export orders supporting partial shipments, PO tracking, and independent commercial, shipment, and payment status axes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/app/shipments"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Truck className="h-4 w-4 text-teal-700" />
            Shipment Tracker
          </Link>
          <button
            type="button"
            disabled={deals.length === 0}
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New Order
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["all", ...ORDER_STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                statusFilter === s
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {s === "all" ? "All" : ORDER_STATUS_LABELS[s as OrderStatus]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order #, PO #, deal..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pe-3 ps-9 text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No export orders found
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Convert an Approved or Accepted quotation from{" "}
            <Link href="/app/quotations" className="font-semibold text-teal-700 underline">
              Quotations
            </Link>{" "}
            into a Draft Order, or create a manual order above.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order # / PO</th>
                  <th className="px-4 py-3">Buyer / Opportunity</th>
                  <th className="px-4 py-3">Total &amp; Terms</th>
                  <th className="px-4 py-3">Order Status</th>
                  <th className="px-4 py-3">Shipments</th>
                  <th className="px-4 py-3">Payment Axis</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        href={`/app/orders/${o.id}`}
                        className="font-mono font-bold text-slate-900 hover:text-teal-700 hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                      <div className="text-xs text-slate-500">
                        PO: {o.customerPoRef || "—"}
                        {o.quoteNumber ? ` · Quote: ${o.quoteNumber}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {o.dealName || "Opportunity"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {o.companyName || o.contactName || "Buyer TBD"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-800 tabular-nums">
                      <div className="font-semibold">
                        {o.currencyCode} {o.totalAmount.toLocaleString()}
                      </div>
                      <div className="text-xs text-slate-500">
                        {o.incoterm}
                        {o.namedPlace ? ` (${o.namedPlace})` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          ORDER_BADGE[o.orderStatus]
                        }`}
                      >
                        {o.orderStatusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          SHIPMENT_BADGE[o.shipmentSummaryStatus]
                        }`}
                      >
                        {o.shipmentSummaryLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                        {o.paymentSummaryStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/app/orders/${o.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800"
                      >
                        Open Order
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Order Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Draft Export Order
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateManualOrder} className="mt-4 space-y-3">
              {error && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Opportunity *
                </label>
                <select
                  value={dealId}
                  onChange={(e) => setDealId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                >
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Buyer PO Ref
                  </label>
                  <input
                    type="text"
                    value={poRef}
                    onChange={(e) => setPoRef(e.target.value)}
                    placeholder="PO-2026-101"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Currency
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Incoterm
                  </label>
                  <input
                    type="text"
                    value={incoterm}
                    onChange={(e) => setIncoterm(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Named Port / Destination
                </label>
                <input
                  type="text"
                  value={namedPlace}
                  onChange={(e) => setNamedPlace(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Initial Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    value={skuCode}
                    onChange={(e) => setSkuCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Ordered Qty *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={orderedQty}
                    onChange={(e) => setOrderedQty(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Unit Price *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Draft Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
