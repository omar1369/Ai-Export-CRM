"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  Plus,
  Search,
  Layers,
  Tag,
  ShieldAlert,
  ArrowRight,
  Lock,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  Role,
  MemberPermissions,
  canViewInternalCosts,
  canApproveQuotations,
} from "@/lib/auth/permissions";
import {
  QuotationSummary,
  PriceListRecord,
} from "@/lib/services/quotations";
import { DealItem } from "@/lib/services/deals";
import {
  QUOTATION_STATUS_LABELS,
  QuotationStatus,
} from "@/lib/validation/quotations";

interface QuotationsListViewProps {
  initialQuotations: QuotationSummary[];
  initialPriceLists: PriceListRecord[];
  deals: DealItem[];
  currentUserRole: Role;
  currentUserPermissions: MemberPermissions;
}

const STATUS_BADGE_STYLES: Record<QuotationStatus, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  pending_approval: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-teal-50 text-teal-800 border-teal-200",
  sent: "bg-sky-50 text-sky-800 border-sky-200",
  accepted: "bg-emerald-50 text-emerald-800 border-emerald-200",
  declined: "bg-rose-50 text-rose-800 border-rose-200",
  expired: "bg-zinc-100 text-zinc-600 border-zinc-200",
  superseded: "bg-slate-100 text-slate-500 border-slate-200",
};

export function QuotationsListView({
  initialQuotations,
  initialPriceLists,
  deals,
  currentUserRole,
  currentUserPermissions,
}: QuotationsListViewProps) {
  const router = useRouter();
  const canViewCosts = canViewInternalCosts(currentUserRole, currentUserPermissions);
  const canManagePriceLists = canApproveQuotations(
    currentUserRole,
    currentUserPermissions
  );

  const [activeTab, setActiveTab] = useState<"quotations" | "price_lists">("quotations");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [quotations] = useState<QuotationSummary[]>(initialQuotations);
  const [priceLists, setPriceLists] = useState<PriceListRecord[]>(initialPriceLists);

  // New Quotation Modal state
  const [showNewQuoteModal, setShowNewQuoteModal] = useState(false);
  const [dealId, setDealId] = useState(deals[0]?.id || "");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [incoterm, setIncoterm] = useState("FOB");
  const [namedPlace, setNamedPlace] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [validityDate, setValidityDate] = useState("");
  const [dispatchTiming, setDispatchTiming] = useState("");
  const [creatingQuote, setCreatingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // New Price List Modal state
  const [showNewPriceListModal, setShowNewPriceListModal] = useState(false);
  const [plName, setPlName] = useState("");
  const [plCurrency, setPlCurrency] = useState("USD");
  const [plIncoterm, setPlIncoterm] = useState("FOB");
  const [plSaving, setPlSaving] = useState(false);
  const [plError, setPlError] = useState<string | null>(null);

  // Add SKU Modal state
  const [addingItemToListId, setAddingItemToListId] = useState<string | null>(null);
  const [skuCode, setSkuCode] = useState("");
  const [productName, setProductName] = useState("");
  const [qualityGrade, setQualityGrade] = useState("");
  const [packagingFormat, setPackagingFormat] = useState("");
  const [packSize, setPackSize] = useState("");
  const [unit, setUnit] = useState("cartons");
  const [moq, setMoq] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [internalUnitCost, setInternalUnitCost] = useState("");
  const [skuSaving, setSkuSaving] = useState(false);
  const [skuError, setSkuError] = useState<string | null>(null);

  const filteredQuotations = quotations.filter((q) => {
    const matchesStatus = statusFilter === "all" || q.status === statusFilter;
    const term = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      q.quoteNumber.toLowerCase().includes(term) ||
      (q.dealName || "").toLowerCase().includes(term) ||
      (q.companyName || "").toLowerCase().includes(term) ||
      (q.contactName || "").toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  async function handleCreateQuotation(e: React.FormEvent) {
    e.preventDefault();
    if (!dealId) {
      setQuoteError("Select an opportunity first.");
      return;
    }
    setCreatingQuote(true);
    setQuoteError(null);
    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deal_id: dealId,
          currency_code: currencyCode.toUpperCase(),
          incoterm: incoterm.toUpperCase(),
          named_place: namedPlace || null,
          payment_terms: paymentTerms || null,
          validity_date: validityDate || null,
          confirmed_dispatch_timing: dispatchTiming || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setQuoteError(json.error || "Failed to create quotation");
        setCreatingQuote(false);
        return;
      }
      router.push(`/app/quotations/${json.data.quotation.id}`);
    } catch {
      setQuoteError("Network error creating quotation");
      setCreatingQuote(false);
    }
  }

  async function handleCreatePriceList(e: React.FormEvent) {
    e.preventDefault();
    setPlSaving(true);
    setPlError(null);
    try {
      const res = await fetch("/api/price-lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: plName,
          currency_code: plCurrency.toUpperCase(),
          default_incoterm: plIncoterm.toUpperCase(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPlError(json.error || "Failed to create price list");
        setPlSaving(false);
        return;
      }
      setPriceLists((prev) => [json.data.priceList, ...prev]);
      setPlName("");
      setShowNewPriceListModal(false);
    } catch {
      setPlError("Network error creating price list");
    } finally {
      setPlSaving(false);
    }
  }

  async function handleAddPriceListItem(e: React.FormEvent) {
    e.preventDefault();
    if (!addingItemToListId) return;
    setSkuSaving(true);
    setSkuError(null);
    try {
      const res = await fetch(`/api/price-lists/${addingItemToListId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku_code: skuCode || null,
          product_name: productName,
          quality_grade: qualityGrade || null,
          packaging_format: packagingFormat || null,
          pack_size: packSize || null,
          unit: unit || "cartons",
          moq: moq ? Number(moq) : null,
          unit_price: Number(unitPrice || 0),
          internal_unit_cost:
            canViewCosts && internalUnitCost ? Number(internalUnitCost) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSkuError(json.error || "Failed to add SKU");
        setSkuSaving(false);
        return;
      }
      const listRes = await fetch("/api/price-lists");
      const listJson = await listRes.json();
      if (listRes.ok && listJson.data?.priceLists) {
        setPriceLists(listJson.data.priceLists);
      }
      setAddingItemToListId(null);
      setSkuCode("");
      setProductName("");
      setQualityGrade("");
      setPackagingFormat("");
      setPackSize("");
      setMoq("");
      setUnitPrice("");
      setInternalUnitCost("");
    } catch {
      setSkuError("Network error saving item");
    } finally {
      setSkuSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quotations & Price Lists
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Versioned multi-option export quotes with totals calculated for you, Incoterm charge flags, and approval checks before sending.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManagePriceLists && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("price_lists");
                setShowNewPriceListModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Tag className="h-4 w-4 text-teal-700" />
              New Price List
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNewQuoteModal(true)}
            disabled={deals.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New Quotation
          </button>
        </div>
      </div>

      {/* View Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("quotations")}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "quotations"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <FileText className="h-4 w-4" />
          Quotations ({quotations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("price_lists")}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "price_lists"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Layers className="h-4 w-4" />
          Price Lists ({priceLists.length})
        </button>
      </div>

      {activeTab === "quotations" ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  "all",
                  "draft",
                  "pending_approval",
                  "approved",
                  "sent",
                  "accepted",
                ] as const
              ).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    statusFilter === s
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {s === "all"
                    ? "All"
                    : QUOTATION_STATUS_LABELS[s as QuotationStatus]}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search quote #, deal, company..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pe-3 ps-9 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {deals.length === 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Create an opportunity in the{" "}
              <Link href="/app/pipeline" className="font-semibold underline">
                Pipeline
              </Link>{" "}
              first before generating a commercial quotation.
            </div>
          )}

          {filteredQuotations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No quotations match your filter
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Start a structured multi-option quotation linked to an active opportunity.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Quote #</th>
                      <th className="px-4 py-3">Opportunity / Buyer</th>
                      <th className="px-4 py-3">Terms</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Valid Until</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredQuotations.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <Link
                            href={`/app/quotations/${q.id}`}
                            className="hover:text-teal-700 hover:underline"
                          >
                            {q.quoteNumber}
                          </Link>
                          <span className="ms-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                            v{q.currentVersion}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">
                            {q.dealName || "Linked Opportunity"}
                          </div>
                          <div className="text-xs text-slate-500">
                            {q.companyName || q.contactName || "Buyer TBD"}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <span className="font-medium">{q.currencyCode}</span> ·{" "}
                          {q.incoterm}
                          {q.namedPlace ? ` (${q.namedPlace})` : ""}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                              STATUS_BADGE_STYLES[q.status] ||
                              STATUS_BADGE_STYLES.draft
                            }`}
                          >
                            {q.status === "approved" && (
                              <Lock className="h-3 w-3" />
                            )}
                            {q.status === "accepted" && (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {q.statusLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {q.validityDate || "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/app/quotations/${q.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800"
                          >
                            Open Builder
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
        </div>
      ) : (
        <div className="space-y-4">
          {!canViewCosts && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
              <ShieldAlert className="h-4 w-4 text-slate-500" />
              Internal SKU unit costs and margins are restricted for your role and hidden automatically.
            </div>
          )}

          {priceLists.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Tag className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No Price Lists configured yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Create an organization price list to pre-fill SKUs, packaging specs, and MOQs in quotations.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {priceLists.map((pl) => (
                <div
                  key={pl.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                    <div>
                      <h3 className="font-semibold text-slate-900">{pl.name}</h3>
                      <p className="text-xs text-slate-500">
                        Default: {pl.currencyCode} · {pl.defaultIncoterm} ·{" "}
                        {pl.items.length} SKU(s)
                      </p>
                    </div>
                    {canManagePriceLists && (
                      <button
                        type="button"
                        onClick={() => setAddingItemToListId(pl.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add SKU
                      </button>
                    )}
                  </div>

                  {pl.items.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-500">
                      No SKU items in this price list yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-100 text-sm">
                        <thead className="bg-white text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="px-4 py-2.5">SKU</th>
                            <th className="px-4 py-2.5">Product</th>
                            <th className="px-4 py-2.5">Packaging / Size</th>
                            <th className="px-4 py-2.5">MOQ</th>
                            <th className="px-4 py-2.5">Unit Price</th>
                            {canViewCosts && (
                              <th className="px-4 py-2.5 text-amber-800">
                                Internal Cost (Restricted)
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {pl.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                                {item.skuCode || "—"}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="font-medium text-slate-900">
                                  {item.productName}
                                </div>
                                {item.qualityGrade && (
                                  <div className="text-xs text-slate-500">
                                    Grade: {item.qualityGrade}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-600">
                                {[item.packagingFormat, item.packSize]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-600">
                                {item.moq !== null
                                  ? `${item.moq} ${item.unit}`
                                  : `— (${item.unit})`}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-slate-900">
                                {pl.currencyCode} {item.unitPrice.toFixed(2)} /{" "}
                                {item.unit}
                              </td>
                              {canViewCosts && (
                                <td className="px-4 py-2.5 font-medium text-amber-800">
                                  {item.internalUnitCost !== null
                                    ? `${pl.currencyCode} ${item.internalUnitCost.toFixed(2)}`
                                    : "Not set"}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Quotation Modal */}
      {showNewQuoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Export Quotation
              </h2>
              <button
                type="button"
                onClick={() => setShowNewQuoteModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuotation} className="mt-4 space-y-4">
              {quoteError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {quoteError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Linked Opportunity *
                </label>
                <select
                  value={dealId}
                  onChange={(e) => setDealId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                >
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.companyName ? `(${d.companyName})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Currency (ISO 3)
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
                  <select
                    value={incoterm}
                    onChange={(e) => setIncoterm(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {["EXW", "FCA", "FOB", "CFR", "CIF", "CIP", "DAP", "DDP"].map(
                      (term) => (
                        <option key={term} value={term}>
                          {term}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Named Port / Place
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Alexandria Port"
                    value={namedPlace}
                    onChange={(e) => setNamedPlace(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Validity Date
                  </label>
                  <input
                    type="date"
                    value={validityDate}
                    onChange={(e) => setValidityDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Payment Terms
                </label>
                <input
                  type="text"
                  placeholder="e.g. 30% advance TT, 70% against B/L copy"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Confirmed Dispatch Timing
                </label>
                <input
                  type="text"
                  placeholder="e.g. 14 working days after deposit & artwork sign-off"
                  value={dispatchTiming}
                  onChange={(e) => setDispatchTiming(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewQuoteModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingQuote}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creatingQuote ? "Creating..." : "Create Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Price List Modal */}
      {showNewPriceListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Create Organization Price List
              </h2>
              <button
                type="button"
                onClick={() => setShowNewPriceListModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePriceList} className="mt-4 space-y-4">
              {plError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {plError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Price List Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Export Wholesale Q4"
                  value={plName}
                  onChange={(e) => setPlName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Currency
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={plCurrency}
                    onChange={(e) => setPlCurrency(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Default Incoterm
                  </label>
                  <input
                    type="text"
                    value={plIncoterm}
                    onChange={(e) => setPlIncoterm(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewPriceListModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={plSaving}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {plSaving ? "Saving..." : "Create Price List"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Price List Item Modal */}
      {addingItemToListId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Add SKU to Price List
              </h2>
              <button
                type="button"
                onClick={() => setAddingItemToListId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddPriceListItem} className="mt-4 space-y-3">
              {skuError && (
                <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {skuError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    value={skuCode}
                    onChange={(e) => setSkuCode(e.target.value)}
                    placeholder="Optional SKU"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Grade
                  </label>
                  <input
                    type="text"
                    value={qualityGrade}
                    onChange={(e) => setQualityGrade(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Packaging
                  </label>
                  <input
                    type="text"
                    value={packagingFormat}
                    onChange={(e) => setPackagingFormat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Pack Size
                  </label>
                  <input
                    type="text"
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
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
                    MOQ
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={moq}
                    onChange={(e) => setMoq(e.target.value)}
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

              {canViewCosts && (
                <div>
                  <label className="block text-xs font-medium text-amber-800">
                    Internal Unit Cost (Restricted — Hidden from Employees & PDFs)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={internalUnitCost}
                    onChange={(e) => setInternalUnitCost(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddingItemToListId(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={skuSaving}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {skuSaving ? "Adding..." : "Save SKU"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
