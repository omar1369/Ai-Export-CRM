"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Landmark,
  Plus,
  Search,
  ShieldCheck,
  Clock,
  AlertTriangle,
  History,
  Send,
  Wrench,
  Lock,
  X,
} from "lucide-react";
import {
  Role,
  MemberPermissions,
  canConfirmPayments,
} from "@/lib/auth/permissions";
import {
  CurrencyVisibilitySummary,
  PaymentInstalmentRecord,
} from "@/lib/services/payments";
import { OrderSummary } from "@/lib/services/orders";
import {
  INSTALMENT_TRIGGER_LABELS,
  INSTALMENT_TRIGGER_TYPES,
  InstalmentStatus,
  InstalmentTriggerType,
} from "@/lib/validation/payments";

interface PaymentsLedgerViewProps {
  initialCurrencies: CurrencyVisibilitySummary[];
  initialInstalments: PaymentInstalmentRecord[];
  orders: OrderSummary[];
  currentUserRole: Role;
  currentUserPermissions: MemberPermissions;
}

const STATUS_STYLE: Record<InstalmentStatus, string> = {
  scheduled: "bg-slate-100 text-slate-700 border-slate-200",
  customer_reported: "bg-amber-50 text-amber-900 border-amber-200",
  partially_paid: "bg-sky-50 text-sky-900 border-sky-200",
  verified_paid: "bg-emerald-50 text-emerald-900 border-emerald-200",
  disputed: "bg-rose-50 text-rose-900 border-rose-200",
  cancelled: "bg-zinc-100 text-zinc-500 border-zinc-200",
};

export function PaymentsLedgerView({
  initialCurrencies,
  initialInstalments,
  orders,
  currentUserRole,
  currentUserPermissions,
}: PaymentsLedgerViewProps) {
  const canConfirm = canConfirmPayments(currentUserRole, currentUserPermissions);

  const [currencies, setCurrencies] =
    useState<CurrencyVisibilitySummary[]>(initialCurrencies);
  const [instalments, setInstalments] =
    useState<PaymentInstalmentRecord[]>(initialInstalments);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Create Schedule Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const scheduledOrderIds = new Set(instalments.map((i) => i.orderId));
  const eligibleOrders = orders.filter((o) => !scheduledOrderIds.has(o.id));
  const [orderId, setOrderId] = useState(eligibleOrders[0]?.id || "");
  const [rows, setRows] = useState<
    Array<{
      instalment_label: string;
      trigger_type: InstalmentTriggerType;
      due_date: string;
      expected_amount: string;
    }>
  >([
    {
      instalment_label: "30% Advance Deposit",
      trigger_type: "order_confirmation",
      due_date: "",
      expected_amount: "",
    },
    {
      instalment_label: "70% Balance Against Shipping Docs",
      trigger_type: "against_bl",
      due_date: "",
      expected_amount: "",
    },
  ]);
  const [creating, setCreating] = useState(false);

  // Action Modals
  const [reportingInst, setReportingInst] =
    useState<PaymentInstalmentRecord | null>(null);
  const [reportAmount, setReportAmount] = useState("");
  const [reportRef, setReportRef] = useState("");
  const [reportNote, setReportNote] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const [confirmingInst, setConfirmingInst] =
    useState<PaymentInstalmentRecord | null>(null);
  const [confirmAmount, setConfirmAmount] = useState("");
  const [confirmRef, setConfirmRef] = useState("");
  const [confirmReconDate, setConfirmReconDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [confirmNote, setConfirmNote] = useState("");

  const [correctingInst, setCorrectingInst] =
    useState<PaymentInstalmentRecord | null>(null);
  const [corrType, setCorrType] = useState<
    "adjustment_correction" | "disputed" | "reconciliation_logged"
  >("adjustment_correction");
  const [corrExpected, setCorrExpected] = useState("");
  const [corrConfirmed, setCorrConfirmed] = useState("");
  const [corrNote, setCorrNote] = useState("");

  async function refreshLedger() {
    const res = await fetch("/api/payments");
    const json = await res.json();
    if (res.ok && json.data) {
      setCurrencies(json.data.currencySummaries);
      setInstalments(json.data.instalments);
    }
  }

  const filtered = instalments.filter((item) => {
    if (statusFilter === "overdue" && !item.isOverdue) return false;
    if (
      statusFilter !== "all" &&
      statusFilter !== "overdue" &&
      item.status !== statusFilter
    ) {
      return false;
    }
    const term = searchQuery.trim().toLowerCase();
    if (!term) return true;
    return (
      (item.orderNumber || "").toLowerCase().includes(term) ||
      (item.customerPoRef || "").toLowerCase().includes(term) ||
      (item.dealName || "").toLowerCase().includes(term) ||
      (item.companyName || "").toLowerCase().includes(term) ||
      item.instalmentLabel.toLowerCase().includes(term)
    );
  });

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!orderId) return;
    setCreating(true);
    setBanner(null);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          instalments: rows.map((r) => ({
            instalment_label: r.instalment_label,
            trigger_type: r.trigger_type,
            due_date: r.due_date || null,
            expected_amount: Number(r.expected_amount) || 0,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to create schedule" });
        setCreating(false);
        return;
      }
      await refreshLedger();
      setShowCreateModal(false);
      setBanner({ type: "success", text: "Payment schedule created." });
    } catch {
      setBanner({ type: "error", text: "Network error creating payment schedule" });
    } finally {
      setCreating(false);
    }
  }

  async function handleReportCustomerSent(e: React.FormEvent) {
    e.preventDefault();
    if (!reportingInst) return;
    setSubmittingAction(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/payments/instalments/${reportingInst.id}/report-sent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reported_amount: Number(reportAmount) || reportingInst.outstandingAmount,
            customer_reference: reportRef || null,
            note: reportNote || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to report notice" });
        return;
      }
      await refreshLedger();
      setReportingInst(null);
      setBanner({
        type: "success",
        text: "Recorded 'Customer reported payment sent' — awaiting Finance confirmation.",
      });
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleConfirmReceived(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmingInst) return;
    setSubmittingAction(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/payments/instalments/${confirmingInst.id}/confirm`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            confirmed_amount:
              Number(confirmAmount) || confirmingInst.outstandingAmount,
            finance_confirmation_reference: confirmRef,
            reconciliation_date: confirmReconDate || null,
            note: confirmNote || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Confirmation blocked" });
        return;
      }
      await refreshLedger();
      setConfirmingInst(null);
      setBanner({
        type: "success",
        text: "Finance confirmation stamped and immutable audit event recorded.",
      });
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleCorrectInstalment(e: React.FormEvent) {
    e.preventDefault();
    if (!correctingInst) return;
    setSubmittingAction(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/payments/instalments/${correctingInst.id}/correct`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event_type: corrType,
            new_expected_amount: corrExpected ? Number(corrExpected) : undefined,
            new_confirmed_amount:
              corrConfirmed !== "" ? Number(corrConfirmed) : undefined,
            note: corrNote,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Correction failed" });
        return;
      }
      await refreshLedger();
      setCorrectingInst(null);
      setBanner({ type: "success", text: "Correction logged into audit history." });
    } finally {
      setSubmittingAction(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payment Visibility Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Isolated per-currency payment instalment tracker. Separating buyer remittance notices from Finance-confirmed bank receipts.
          </p>
        </div>

        <button
          type="button"
          disabled={eligibleOrders.length === 0}
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Schedule Order Payments
        </button>
      </div>

      {/* Scope & Role Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
        <div>
          <strong>Operational Visibility Only:</strong> Currencies are strictly separated (never converted or summed across currencies). Not accounting, revenue, or profit reporting.
        </div>
        {!canConfirm && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-900">
            <Lock className="h-3 w-3" />
            Finance Confirm Locked to Finance / Admin
          </span>
        )}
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

      {/* Per-Currency Breakdown Cards (Strictly Unmixed) */}
      {currencies.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {currencies.map((c) => (
            <div
              key={c.currencyCode}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-teal-700" />
                  <span className="font-mono text-base font-bold text-slate-900">
                    {c.currencyCode} Ledger
                  </span>
                </div>
                <span className="text-xs text-slate-500">Unconverted</span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div>
                  <dt className="text-slate-500">Confirmed Received</dt>
                  <dd className="text-base font-bold text-emerald-700">
                    {c.currencyCode} {c.confirmedReceived.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Customer Reported</dt>
                  <dd className="text-base font-bold text-amber-700">
                    {c.currencyCode} {c.customerReportedPending.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Total Outstanding</dt>
                  <dd className="text-base font-bold text-slate-900">
                    {c.currencyCode} {c.outstandingTotal.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-rose-700">Overdue ({c.overdueCount})</dt>
                  <dd className="text-base font-bold text-rose-700">
                    {c.currencyCode} {c.overdueTotal.toLocaleString()}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "all", label: "All Instalments" },
            { key: "overdue", label: "Overdue" },
            { key: "customer_reported", label: "Customer Reported (Verify)" },
            { key: "scheduled", label: "Scheduled" },
            { key: "verified_paid", label: "Confirmed Paid" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                statusFilter === tab.key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order #, PO #, buyer..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pe-3 ps-9 text-sm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Landmark className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No payment instalments match this view
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Schedule payment instalments for an active order to monitor buyer transfer notices and Finance confirmations.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {item.instalmentLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        STATUS_STYLE[item.status]
                      }`}
                    >
                      {item.status === "verified_paid" && (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      {item.status === "customer_reported" && (
                        <Clock className="h-3 w-3" />
                      )}
                      {item.statusLabel}
                    </span>
                    {item.isOverdue && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-800">
                        <AlertTriangle className="h-3 w-3" />
                        Overdue ({item.overdueDays}d)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    Order:{" "}
                    <Link
                      href={`/app/orders/${item.orderId}`}
                      className="font-mono font-semibold text-teal-700 hover:underline"
                    >
                      {item.orderNumber || "View Order"}
                    </Link>
                    {item.companyName ? ` · ${item.companyName}` : ""}
                    {" · "}
                    {item.triggerLabel}
                    {item.dueDate ? ` (Due: ${item.dueDate})` : ""}
                    {item.lastReconciliationDate
                      ? ` · Reconciled: ${item.lastReconciliationDate}`
                      : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <div className="text-right text-xs">
                    <div className="font-semibold text-slate-900">
                      Expected: {item.currencyCode} {item.expectedAmount.toLocaleString()}
                    </div>
                    <div className="text-amber-800">
                      Outstanding: {item.currencyCode}{" "}
                      {item.outstandingAmount.toLocaleString()}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {item.status !== "verified_paid" && (
                      <button
                        type="button"
                        onClick={() => {
                          setReportingInst(item);
                          setReportAmount(String(item.outstandingAmount));
                          setReportRef(item.customerReference || "");
                          setReportNote("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Report Sent
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!canConfirm || item.status === "verified_paid"}
                      onClick={() => {
                        setConfirmingInst(item);
                        setConfirmAmount(String(item.outstandingAmount));
                        setConfirmRef("");
                        setConfirmNote("");
                      }}
                      title={
                        canConfirm
                          ? "Confirm funds received in bank"
                          : "Restricted to Finance role or authorized Admin"
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Confirm Received
                    </button>

                    {canConfirm && (
                      <button
                        type="button"
                        onClick={() => {
                          setCorrectingInst(item);
                          setCorrExpected(String(item.expectedAmount));
                          setCorrConfirmed(
                            item.financeConfirmedAmount !== null
                              ? String(item.financeConfirmedAmount)
                              : ""
                          );
                          setCorrNote("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        Correct
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAuditId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                    >
                      <History className="h-3.5 w-3.5" />
                      Audit ({item.events.length})
                    </button>
                  </div>
                </div>
              </div>

              {/* Dual State Verification Details */}
              {(item.customerReportedAt || item.financeConfirmedAt) && (
                <div className="grid gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] sm:grid-cols-2">
                  <div>
                    <strong className="text-amber-800">Customer Notice:</strong>{" "}
                    {item.customerReportedAt
                      ? `${item.currencyCode} ${item.customerReportedAmount?.toLocaleString()} reported on ${item.customerReportedAt.slice(0, 10)}${item.customerReference ? ` (Ref: ${item.customerReference})` : ""}`
                      : "Not reported yet"}
                  </div>
                  <div>
                    <strong className="text-emerald-800">Finance Stamp:</strong>{" "}
                    {item.financeConfirmedAt
                      ? `${item.currencyCode} ${item.financeConfirmedAmount?.toLocaleString()} verified by ${item.financeConfirmedByName || "Finance"} on ${item.financeConfirmedAt.slice(0, 10)} (Ref: ${item.financeConfirmationReference || "—"})`
                      : "Pending Finance bank verification"}
                  </div>
                </div>
              )}

              {/* Append-Only Event Audit Drawer */}
              {expandedAuditId === item.id && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-800">
                    Immutable Audit Trail
                  </div>
                  {item.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-1 text-[11px] text-slate-600 last:border-0"
                    >
                      <div>
                        <span className="font-semibold uppercase text-slate-800">
                          {ev.eventType.replace(/_/g, " ")}
                        </span>
                        {ev.amount !== null
                          ? ` • ${ev.currencyCode} ${ev.amount.toLocaleString()}`
                          : ""}
                        {ev.referenceCode ? ` • Ref: ${ev.referenceCode}` : ""}
                        {ev.note ? ` — ${ev.note}` : ""}
                      </div>
                      <span className="text-slate-400">
                        {ev.actorName || "User"} • {ev.createdAt.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Schedule Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Schedule Order Payment Instalments
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSchedule} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Target Order *
                </label>
                <select
                  required
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {eligibleOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.currencyCode} {o.totalAmount.toLocaleString()} (
                      {o.companyName || o.dealName || "Order"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                {rows.map((r, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      required
                      value={r.instalment_label}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, instalment_label: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Label"
                      className="rounded border border-slate-300 px-2 py-1 text-xs sm:col-span-4"
                    />
                    <select
                      value={r.trigger_type}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  trigger_type: e.target.value as InstalmentTriggerType,
                                }
                              : item
                          )
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs sm:col-span-3"
                    >
                      {INSTALMENT_TRIGGER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {INSTALMENT_TRIGGER_LABELS[t]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={r.due_date}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, due_date: e.target.value } : item
                          )
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs sm:col-span-3"
                    />
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      placeholder="Amount"
                      value={r.expected_amount}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, expected_amount: e.target.value } : item
                          )
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs sm:col-span-2"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      {
                        instalment_label: `Instalment ${prev.length + 1}`,
                        trigger_type: "custom_date",
                        due_date: "",
                        expected_amount: "",
                      },
                    ])
                  }
                  className="text-xs font-medium text-teal-700 hover:underline"
                >
                  + Add Instalment
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Payment Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Customer Sent Modal */}
      {reportingInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Record Customer Transfer Notice
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Logs buyer claim that payment was sent; does NOT confirm bank receipt.
            </p>
            <form onSubmit={handleReportCustomerSent} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reported Amount ({reportingInst.currencyCode}) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={reportAmount}
                  onChange={(e) => setReportAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  SWIFT / Transfer Reference
                </label>
                <input
                  type="text"
                  value={reportRef}
                  onChange={(e) => setReportRef(e.target.value)}
                  placeholder="Optional SWIFT MT103 ref"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={reportNote}
                  onChange={(e) => setReportNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportingInst(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Log Customer Sent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Finance Confirm Received Modal */}
      {confirmingInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Finance Confirm Funds Received
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Strictly Finance / Admin verified bank settlement stamp.
            </p>
            <form onSubmit={handleConfirmReceived} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Confirmed Received Amount ({confirmingInst.currencyCode}) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={confirmAmount}
                  onChange={(e) => setConfirmAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Bank / Remittance Advice Reference *
                </label>
                <input
                  type="text"
                  required
                  value={confirmRef}
                  onChange={(e) => setConfirmRef(e.target.value)}
                  placeholder="BANK-CREDIT-88412"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reconciliation Date
                </label>
                <input
                  type="date"
                  value={confirmReconDate}
                  onChange={(e) => setConfirmReconDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Verification Note
                </label>
                <input
                  type="text"
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmingInst(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Confirm Funds Received
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Finance Correction Modal */}
      {correctingInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Log Payment Correction / Dispute
            </h2>
            <form onSubmit={handleCorrectInstalment} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Event Type
                </label>
                <select
                  value={corrType}
                  onChange={(e) =>
                    setCorrType(
                      e.target.value as
                        | "adjustment_correction"
                        | "disputed"
                        | "reconciliation_logged"
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="adjustment_correction">Amount / Schedule Adjustment</option>
                  <option value="disputed">Flag Disputed / Hold</option>
                  <option value="reconciliation_logged">Bank Reconciliation Note</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Adjusted Expected Amount
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={corrExpected}
                    onChange={(e) => setCorrExpected(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Adjusted Confirmed Amount
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={corrConfirmed}
                    onChange={(e) => setCorrConfirmed(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Audit Explanation (Required) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={corrNote}
                  onChange={(e) => setCorrNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectingInst(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Record Audit Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
