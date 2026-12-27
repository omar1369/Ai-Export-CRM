"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  CheckCircle2,
  Send,
  FileDown,
  Upload,
  Mail,
  Plus,
  Trash2,
  AlertTriangle,
  Lock,
  History,
  ExternalLink,
  ShieldCheck,
  X,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Role,
  MemberPermissions,
  canViewInternalCosts,
  canApproveQuotations,
} from "@/lib/auth/permissions";
import {
  QuotationDetail,
  PriceListRecord,
} from "@/lib/services/quotations";
import { KnowledgeItemRecord } from "@/lib/services/knowledge";
import {
  CHARGE_HANDLING_STATUSES,
  CHARGE_TYPES,
  ChargeHandlingStatus,
  QuotationChargeType,
} from "@/lib/validation/quotations";
import { calculateAlternativeSummary } from "@/lib/pricing/quotation-math";
import { useLocale } from "@/components/i18n/locale-provider";

interface QuotationBuilderViewProps {
  initialQuotation: QuotationDetail;
  priceLists: PriceListRecord[];
  approvedKnowledge: KnowledgeItemRecord[];
  currentUserRole: Role;
  currentUserPermissions: MemberPermissions;
  minGrossMarginPct?: number | null;
}

interface EditableLine {
  id: string;
  knowledgeItemId: string | null;
  priceListItemId: string | null;
  skuCode: string;
  productName: string;
  qualityGrade: string;
  certifications: string;
  packagingFormat: string;
  packSize: string;
  unitsPerCase: string;
  labelLanguage: string;
  quantity: string;
  unit: string;
  moq: string;
  unitPrice: string;
  discountPct: string;
  taxPct: string;
  internalUnitCost: string;
}

interface EditableCharge {
  id: string;
  chargeType: QuotationChargeType;
  label: string;
  handlingStatus: ChargeHandlingStatus;
  isRequired: boolean;
  amount: string;
  notes: string;
}

interface EditableAlternative {
  id: string;
  label: string;
  notes: string;
  isSelectedByBuyer: boolean;
  lines: EditableLine[];
  charges: EditableCharge[];
}

function mapQuotationToEditable(q: QuotationDetail): EditableAlternative[] {
  return q.alternatives.map((alt) => ({
    id: alt.id,
    label: alt.label,
    notes: alt.notes || "",
    isSelectedByBuyer: alt.isSelectedByBuyer,
    lines: alt.lines.map((l) => ({
      id: l.id,
      knowledgeItemId: l.knowledgeItemId,
      priceListItemId: l.priceListItemId,
      skuCode: l.skuCode || "",
      productName: l.productName,
      qualityGrade: l.qualityGrade || "",
      certifications: l.certifications || "",
      packagingFormat: l.packagingFormat || "",
      packSize: l.packSize || "",
      unitsPerCase: l.unitsPerCase !== null ? String(l.unitsPerCase) : "",
      labelLanguage: l.labelLanguage || "",
      quantity: String(l.quantity),
      unit: l.unit,
      moq: l.moq !== null ? String(l.moq) : "",
      unitPrice: String(l.unitPrice),
      discountPct: String(l.discountPct),
      taxPct: String(l.taxPct),
      internalUnitCost:
        l.internalUnitCost !== null ? String(l.internalUnitCost) : "",
    })),
    charges: alt.charges.map((c) => ({
      id: c.id,
      chargeType: c.chargeType,
      label: c.label,
      handlingStatus: c.handlingStatus,
      isRequired: c.isRequired,
      amount: String(c.amount),
      notes: c.notes || "",
    })),
  }));
}

export function QuotationBuilderView({
  initialQuotation,
  priceLists,
  approvedKnowledge,
  currentUserRole,
  currentUserPermissions,
  minGrossMarginPct = null,
}: QuotationBuilderViewProps) {
  const router = useRouter();
  const { dict } = useLocale();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canViewCosts = canViewInternalCosts(currentUserRole, currentUserPermissions);
  const canApprove = canApproveQuotations(currentUserRole, currentUserPermissions);

  const [quotation, setQuotation] = useState<QuotationDetail>(initialQuotation);
  const [currencyCode, setCurrencyCode] = useState(initialQuotation.currencyCode);
  const [incoterm, setIncoterm] = useState(initialQuotation.incoterm);
  const [namedPlace, setNamedPlace] = useState(initialQuotation.namedPlace || "");
  const [paymentTerms, setPaymentTerms] = useState(initialQuotation.paymentTerms || "");
  const [validityDate, setValidityDate] = useState(initialQuotation.validityDate || "");
  const [dispatchTiming, setDispatchTiming] = useState(
    initialQuotation.confirmedDispatchTiming || ""
  );
  const [exclusions, setExclusions] = useState(initialQuotation.exclusions || "");
  const [changeNotes, setChangeNotes] = useState("");
  const [alternatives, setAlternatives] = useState<EditableAlternative[]>(() =>
    mapQuotationToEditable(initialQuotation)
  );
  const [activeAltIndex, setActiveAltIndex] = useState(0);

  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [draftingEmail, setDraftingEmail] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Acceptance modal state
  const [showAcceptModal, setShowAcceptModal] = useState(false);
  const [acceptedPoRef, setAcceptedPoRef] = useState(initialQuotation.acceptedPoRef || "");
  const [acceptanceNotes, setAcceptanceNotes] = useState(
    initialQuotation.acceptanceEvidenceNotes || ""
  );
  const [selectedAlternativeId, setSelectedAlternativeId] = useState(
    initialQuotation.alternatives[0]?.id || ""
  );
  const [showVersionHistory, setShowVersionHistory] = useState(false);

  const activeAlt = alternatives[activeAltIndex] || alternatives[0];
  const allPriceListItems = priceLists.flatMap((pl) =>
    pl.items.map((item) => ({ ...item, priceListName: pl.name }))
  );

  const computedActiveTotals = calculateAlternativeSummary({
    lines: (activeAlt?.lines || []).map((l) => ({
      quantity: Number(l.quantity) || 0,
      unitPrice: Number(l.unitPrice) || 0,
      discountPct: Number(l.discountPct) || 0,
      taxPct: Number(l.taxPct) || 0,
      internalUnitCost:
        canViewCosts && l.internalUnitCost !== ""
          ? Number(l.internalUnitCost)
          : null,
    })),
    charges: (activeAlt?.charges || []).map((c) => ({
      handlingStatus: c.handlingStatus,
      isRequired: c.isRequired,
      amount: Number(c.amount) || 0,
    })),
    includeInternalCosts: canViewCosts,
  });

  const unresolvedChargesCount = alternatives.reduce(
    (sum, alt) =>
      sum +
      alt.charges.filter(
        (c) => c.isRequired && c.handlingStatus === "awaiting_confirmation"
      ).length,
    0
  );

  function updateActiveAlt(updater: (alt: EditableAlternative) => EditableAlternative) {
    setAlternatives((prev) =>
      prev.map((alt, idx) => (idx === activeAltIndex ? updater(alt) : alt))
    );
  }

  function handleAddOption() {
    if (alternatives.length >= 5) return;
    const letter = String.fromCharCode(65 + alternatives.length);
    const clonedFirst = alternatives[0];
    setAlternatives((prev) => [
      ...prev,
      {
        id: `new_${Date.now()}`,
        label: `Option ${letter}`,
        notes: "",
        isSelectedByBuyer: false,
        lines: clonedFirst
          ? clonedFirst.lines.map((l) => ({ ...l, id: `new_l_${Date.now()}_${Math.random()}` }))
          : [],
        charges: clonedFirst
          ? clonedFirst.charges.map((c) => ({ ...c, id: `new_c_${Date.now()}_${Math.random()}` }))
          : [],
      },
    ]);
    setActiveAltIndex(alternatives.length);
  }

  function handleAddBlankLine() {
    updateActiveAlt((alt) => ({
      ...alt,
      lines: [
        ...alt.lines,
        {
          id: `new_l_${Date.now()}`,
          knowledgeItemId: null,
          priceListItemId: null,
          skuCode: "",
          productName: "New Export Product",
          qualityGrade: "",
          certifications: "",
          packagingFormat: "",
          packSize: "",
          unitsPerCase: "",
          labelLanguage: "",
          quantity: "1",
          unit: "cartons",
          moq: "",
          unitPrice: "0",
          discountPct: "0",
          taxPct: "0",
          internalUnitCost: "",
        },
      ],
    }));
  }

  function handlePrefillFromPriceList(itemId: string) {
    const item = allPriceListItems.find((i) => i.id === itemId);
    if (!item) return;
    updateActiveAlt((alt) => ({
      ...alt,
      lines: [
        ...alt.lines,
        {
          id: `new_l_${Date.now()}`,
          knowledgeItemId: item.knowledgeItemId,
          priceListItemId: item.id,
          skuCode: item.skuCode || "",
          productName: item.productName,
          qualityGrade: item.qualityGrade || "",
          certifications: "",
          packagingFormat: item.packagingFormat || "",
          packSize: item.packSize || "",
          unitsPerCase: "",
          labelLanguage: "",
          quantity: item.moq ? String(item.moq) : "1",
          unit: item.unit,
          moq: item.moq ? String(item.moq) : "",
          unitPrice: String(item.unitPrice),
          discountPct: "0",
          taxPct: "0",
          internalUnitCost:
            canViewCosts && item.internalUnitCost !== null
              ? String(item.internalUnitCost)
              : "",
        },
      ],
    }));
  }

  function handlePrefillFromKnowledge(knowledgeId: string) {
    const item = approvedKnowledge.find((k) => k.id === knowledgeId);
    if (!item) return;
    updateActiveAlt((alt) => ({
      ...alt,
      lines: [
        ...alt.lines,
        {
          id: `new_l_${Date.now()}`,
          knowledgeItemId: item.id,
          priceListItemId: null,
          skuCode: item.skuCode || "",
          productName: item.title,
          qualityGrade: "",
          certifications: item.content.slice(0, 120),
          packagingFormat: "",
          packSize: "",
          unitsPerCase: "",
          labelLanguage: "",
          quantity: "1",
          unit: "cartons",
          moq: "",
          unitPrice: "0",
          discountPct: "0",
          taxPct: "0",
          internalUnitCost: "",
        },
      ],
    }));
  }

  function handleAddCharge() {
    updateActiveAlt((alt) => ({
      ...alt,
      charges: [
        ...alt.charges,
        {
          id: `new_c_${Date.now()}`,
          chargeType: "other",
          label: "Handling / Documentation",
          handlingStatus: "awaiting_confirmation",
          isRequired: true,
          amount: "0",
          notes: "",
        },
      ],
    }));
  }

  async function handleSave() {
    setSaving(true);
    setBanner(null);
    try {
      const payload = {
        currency_code: currencyCode.toUpperCase(),
        incoterm: incoterm.toUpperCase(),
        named_place: namedPlace || null,
        payment_terms: paymentTerms || null,
        validity_date: validityDate || null,
        confirmed_dispatch_timing: dispatchTiming || null,
        exclusions: exclusions || null,
        change_notes: changeNotes || null,
        alternatives: alternatives.map((alt) => ({
          label: alt.label,
          notes: alt.notes || null,
          is_selected_by_buyer: alt.isSelectedByBuyer,
          lines: alt.lines.map((l) => ({
            knowledge_item_id: l.knowledgeItemId || null,
            price_list_item_id: l.priceListItemId || null,
            sku_code: l.skuCode || null,
            product_name: l.productName,
            quality_grade: l.qualityGrade || null,
            certifications: l.certifications || null,
            packaging_format: l.packagingFormat || null,
            pack_size: l.packSize || null,
            units_per_case: l.unitsPerCase ? Number(l.unitsPerCase) : null,
            label_language: l.labelLanguage || null,
            quantity: Number(l.quantity) || 1,
            unit: l.unit || "cartons",
            moq: l.moq ? Number(l.moq) : null,
            unit_price: Number(l.unitPrice) || 0,
            discount_pct: Number(l.discountPct) || 0,
            tax_pct: Number(l.taxPct) || 0,
            internal_unit_cost:
              canViewCosts && l.internalUnitCost !== ""
                ? Number(l.internalUnitCost)
                : null,
          })),
          charges: alt.charges.map((c) => ({
            charge_type: c.chargeType,
            label: c.label,
            handling_status: c.handlingStatus,
            is_required: c.isRequired,
            amount: Number(c.amount) || 0,
            notes: c.notes || null,
          })),
        })),
      };

      const res = await fetch(`/api/quotations/${quotation.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to save quotation" });
        return;
      }

      const updated: QuotationDetail = json.data.quotation;
      setQuotation(updated);
      setAlternatives(mapQuotationToEditable(updated));
      setChangeNotes("");
      setBanner({
        type: "success",
        text: `Saved Quotation ${updated.quoteNumber} (v${updated.currentVersion}).`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error saving quotation" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTransition(
    action:
      | "submit_for_approval"
      | "approve"
      | "mark_sent"
      | "record_acceptance"
      | "mark_declined"
      | "mark_expired",
    extra?: Record<string, unknown>
  ) {
    setTransitioning(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(extra || {}) }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Transition blocked" });
        return;
      }
      const updated: QuotationDetail = json.data.quotation;
      setQuotation(updated);
      setAlternatives(mapQuotationToEditable(updated));
      setShowAcceptModal(false);
      setBanner({
        type: "success",
        text: `Quotation status updated to ${updated.statusLabel}.`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error changing status" });
    } finally {
      setTransitioning(false);
    }
  }

  async function handleUploadExternalPdf(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/quotations/${quotation.id}/external-pdf`, {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to upload PDF" });
        return;
      }
      setQuotation((prev) => ({
        ...prev,
        externalPdfPath: json.data.storagePath,
        externalPdfName: json.data.fileName,
      }));
      setBanner({
        type: "success",
        text: `Attached external PDF: ${json.data.fileName}`,
      });
    } catch {
      setBanner({ type: "error", text: "Failed to upload PDF" });
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleCreateDraftOrder() {
    setCreatingOrder(true);
    setBanner(null);
    try {
      const res = await fetch("/api/orders/from-quotation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quotation_id: quotation.id,
          alternative_id: activeAlt?.id || null,
          customer_po_ref: quotation.acceptedPoRef || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to create draft order" });
        setCreatingOrder(false);
        return;
      }
      router.push(`/app/orders/${json.data.order.id}`);
    } catch {
      setBanner({ type: "error", text: "Network error converting quote to order" });
      setCreatingOrder(false);
    }
  }

  async function handleOpenExternalPdf() {
    const res = await fetch(`/api/quotations/${quotation.id}/external-pdf`);
    const json = await res.json();
    if (res.ok && json.data?.signedUrl) {
      window.open(json.data.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      setBanner({ type: "error", text: json.error || "Could not open external PDF" });
    }
  }

  async function handleDraftEmail() {
    setDraftingEmail(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}/draft-email`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to generate cover draft" });
        return;
      }
      router.push("/app/email-drafts");
    } catch {
      setBanner({ type: "error", text: "Network error preparing email draft" });
    } finally {
      setDraftingEmail(false);
    }
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Top Navigation & Document Title */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link
              href="/app/quotations"
              className="inline-flex items-center gap-1 hover:text-teal-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quotations
            </Link>
            <span>/</span>
            <Link
              href={`/app/deals/${quotation.dealId}`}
              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
            >
              {quotation.dealName || "Opportunity Workspace"}
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              {quotation.quoteNumber}
            </h1>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              v{quotation.currentVersion}
            </span>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-0.5 text-xs font-semibold text-teal-800">
              {quotation.statusLabel}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Buyer: {quotation.companyName || "—"} · Contact:{" "}
            {quotation.contactName || "—"}
          </p>
        </div>

        {/* Action Strip — One Primary Action + Secondary Actions in More Menu */}
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            onChange={handleUploadExternalPdf}
            className="hidden"
          />

          {(() => {
            const isApprovedForBuyer = ["approved", "sent", "accepted"].includes(
              quotation.status
            );
            const hasLinkedContact = Boolean(quotation.contactId);
            const customerActionsReady = isApprovedForBuyer && hasLinkedContact;
            const disabledReason = !isApprovedForBuyer
              ? dict.quotationBuilder.approveFirstHint
              : !hasLinkedContact
              ? dict.quotationBuilder.linkContactHint
              : undefined;

            return (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                    {dict.quotationBuilder.moreActions}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem
                    onClick={() => setShowVersionHistory((v) => !v)}
                    className="gap-2 text-xs"
                  >
                    <History className="h-3.5 w-3.5" />
                    {dict.quotationBuilder.versions} ({quotation.versions.length})
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={!customerActionsReady}
                    onClick={() => {
                      if (customerActionsReady) {
                        window.open(`/api/quotations/${quotation.id}/pdf`, "_blank", "noopener,noreferrer");
                      }
                    }}
                    title={disabledReason}
                    className="gap-2 text-xs"
                  >
                    <FileDown className="h-3.5 w-3.5 text-teal-700" />
                    {dict.quotationBuilder.customerPdf}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!customerActionsReady}
                    onClick={() => {
                      if (customerActionsReady) {
                        window.open(
                          `/app/quotations/${quotation.id}/print?lang=bilingual`,
                          "_blank",
                          "noopener,noreferrer"
                        );
                      }
                    }}
                    title={disabledReason}
                    className="gap-2 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-teal-700" />
                    Bilingual Print / PDF (EN/AR)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={draftingEmail || !customerActionsReady}
                    onClick={() => {
                      if (customerActionsReady) handleDraftEmail();
                    }}
                    title={disabledReason}
                    className="gap-2 text-xs"
                  >
                    <Mail className="h-3.5 w-3.5 text-teal-700" />
                    {draftingEmail ? "Drafting..." : dict.quotationBuilder.draftCoverEmail}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={uploadingPdf}
                    onClick={() => fileInputRef.current?.click()}
                    className="gap-2 text-xs"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPdf ? "Uploading..." : dict.quotationBuilder.attachExternalPdf}
                  </DropdownMenuItem>
                  {quotation.externalPdfPath && (
                    <DropdownMenuItem
                      onClick={handleOpenExternalPdf}
                      className="gap-2 text-xs text-sky-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {quotation.externalPdfName || "External PDF"}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          })()}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? dict.quotationBuilder.saving : dict.quotationBuilder.saveVersion}
          </button>
        </div>
      </div>

      {/* Notifications & Approval Lock Warnings */}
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

      {(quotation.status === "approved" || quotation.status === "sent") && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Version v{quotation.currentVersion} is locked ({quotation.statusLabel}).</strong>{" "}
            Clicking <strong>Save Version</strong> after editing commercial fields or pricing automatically preserves this approved version in history and starts{" "}
            <strong>Draft v{quotation.currentVersion + 1}</strong> requiring fresh approval.
          </div>
        </div>
      )}

      {unresolvedChargesCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>{unresolvedChargesCount} required trade charge(s) are still &quot;Awaiting Confirmation&quot;.</strong>{" "}
            Update each required charge to Included, Separate, or Excluded before requesting final approval.
          </div>
        </div>
      )}

      {/* Version History Drawer */}
      {showVersionHistory && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900">{dict.quotationBuilder.versionHistory}</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {quotation.versions.map((v) => (
              <div
                key={v.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>Version v{v.versionNumber}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[11px] uppercase text-slate-600">
                    {v.statusAtSnapshot}
                  </span>
                </div>
                <p className="mt-1 text-slate-600">
                  {v.changeNotes || "Snapshot recorded"}
                </p>
                {v.isLocked && (
                  <p className="mt-1 inline-flex items-center gap-1 font-medium text-teal-700">
                    <Lock className="h-3 w-3" /> Locked Snapshot
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Workflow Transitions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">{dict.quotationBuilder.workflowGate}</span>{" "}
          {dict.quotationBuilder.workflowSteps}
        </div>
        <div className="flex flex-wrap gap-2">
          {quotation.status === "draft" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("submit_for_approval")}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {dict.quotationBuilder.submitForApproval}
            </button>
          )}
          {(quotation.status === "pending_approval" ||
            (quotation.status === "draft" && canApprove)) && (
            <button
              type="button"
              disabled={transitioning || !canApprove}
              onClick={() => handleTransition("approve")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              title={
                canApprove
                  ? "Approve quotation"
                  : "Requires Manager or Admin approval permission"
              }
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Approve Quotation
            </button>
          )}
          {quotation.status === "approved" && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => handleTransition("mark_sent")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Mark Sent to Buyer
            </button>
          )}
          {(quotation.status === "approved" || quotation.status === "sent") && (
            <button
              type="button"
              disabled={transitioning}
              onClick={() => setShowAcceptModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Record Buyer Acceptance
            </button>
          )}
          {["approved", "sent", "accepted"].includes(quotation.status) && (
            <button
              type="button"
              disabled={creatingOrder}
              onClick={handleCreateDraftOrder}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creatingOrder ? "Creating Draft Order..." : "Create Draft Order"}
            </button>
          )}
        </div>
      </div>

      {/* Trade Terms Header */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-4">
        <div>
          <label className="block text-xs font-medium text-slate-600">Currency</label>
          <input
            type="text"
            maxLength={3}
            value={currencyCode}
            onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">Incoterm</label>
          <select
            value={incoterm}
            onChange={(e) => setIncoterm(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            {["EXW", "FCA", "FOB", "CFR", "CIF", "CIP", "DAP", "DDP"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Named Port / Place
          </label>
          <input
            type="text"
            value={namedPlace}
            onChange={(e) => setNamedPlace(e.target.value)}
            placeholder="e.g. Port Said / Rotterdam"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Validity Date
          </label>
          <input
            type="date"
            value={validityDate}
            onChange={(e) => setValidityDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-slate-600">
            Payment Terms
          </label>
          <input
            type="text"
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
            placeholder="e.g. 30% advance TT, balance against scan of B/L"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Confirmed Dispatch Timing
          </label>
          <input
            type="text"
            value={dispatchTiming}
            onChange={(e) => setDispatchTiming(e.target.value)}
            placeholder="e.g. 15 days from deposit"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">
            Exclusions
          </label>
          <input
            type="text"
            value={exclusions}
            onChange={(e) => setExclusions(e.target.value)}
            placeholder="e.g. Import customs duties"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {/* Multi-Alternative Tabs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
          {alternatives.map((alt, idx) => (
            <button
              key={alt.id}
              type="button"
              onClick={() => setActiveAltIndex(idx)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                idx === activeAltIndex
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {alt.label}
              {alt.isSelectedByBuyer && " ✓"}
            </button>
          ))}
          {alternatives.length < 5 && (
            <button
              type="button"
              onClick={handleAddOption}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:border-teal-600 hover:text-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Option
            </button>
          )}
        </div>

        {activeAlt && (
          <div className="space-y-5">
            {/* Option Header & Prefill Tools */}
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={activeAlt.label}
                  onChange={(e) =>
                    updateActiveAlt((alt) => ({ ...alt, label: e.target.value }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
                />
                <input
                  type="text"
                  value={activeAlt.notes}
                  onChange={(e) =>
                    updateActiveAlt((alt) => ({ ...alt, notes: e.target.value }))
                  }
                  placeholder="Option notes (e.g. Palletized 20ft FCL)"
                  className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {allPriceListItems.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handlePrefillFromPriceList(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">+ Prefill from Price List...</option>
                    {allPriceListItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.productName} ({item.unitPrice} / {item.unit})
                      </option>
                    ))}
                  </select>
                )}

                {approvedKnowledge.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handlePrefillFromKnowledge(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">+ Prefill Approved Spec...</option>
                    {approvedKnowledge.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.title} {k.skuCode ? `[${k.skuCode}]` : ""}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={handleAddBlankLine}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Product Line
                </button>
              </div>
            </div>

            {/* Product Line Items Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">SKU / Product</th>
                      <th className="px-3 py-2.5">Packaging & Grade</th>
                      <th className="px-3 py-2.5">Qty / Unit</th>
                      <th className="px-3 py-2.5">Unit Price</th>
                      <th className="px-3 py-2.5">Disc %</th>
                      <th className="px-3 py-2.5">Tax %</th>
                      {canViewCosts && (
                        <th className="px-3 py-2.5 text-amber-800">
                          Unit Cost (Internal)
                        </th>
                      )}
                      <th className="px-3 py-2.5 text-right">Line Total</th>
                      <th className="px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeAlt.lines.map((line, lIdx) => {
                      const gross =
                        (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                      const net =
                        gross -
                        gross * ((Number(line.discountPct) || 0) / 100);
                      const lineTotal =
                        net + net * ((Number(line.taxPct) || 0) / 100);

                      return (
                        <tr key={line.id}>
                          <td className="space-y-1 px-3 py-2.5">
                            <input
                              type="text"
                              value={line.skuCode}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, skuCode: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              placeholder="SKU"
                              className="w-28 rounded border border-slate-200 px-2 py-1 font-mono text-[11px]"
                            />
                            <input
                              type="text"
                              value={line.productName}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, productName: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="block w-48 rounded border border-slate-300 px-2 py-1 font-medium text-slate-900"
                            />
                          </td>
                          <td className="space-y-1 px-3 py-2.5">
                            <input
                              type="text"
                              value={line.packagingFormat}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, packagingFormat: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              placeholder="Packaging / Carton"
                              className="block w-36 rounded border border-slate-200 px-2 py-1"
                            />
                            <input
                              type="text"
                              value={line.packSize}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, packSize: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              placeholder="Pack size / Grade"
                              className="block w-36 rounded border border-slate-200 px-2 py-1"
                            />
                          </td>
                          <td className="space-y-1 px-3 py-2.5">
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={line.quantity}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, quantity: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="w-20 rounded border border-slate-300 px-2 py-1"
                            />
                            <input
                              type="text"
                              value={line.unit}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, unit: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="block w-20 rounded border border-slate-200 px-2 py-1"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={line.unitPrice}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, unitPrice: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="w-24 rounded border border-slate-300 px-2 py-1"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={line.discountPct}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, discountPct: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="w-16 rounded border border-slate-300 px-2 py-1"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={line.taxPct}
                              onChange={(e) =>
                                updateActiveAlt((alt) => ({
                                  ...alt,
                                  lines: alt.lines.map((item, idx) =>
                                    idx === lIdx
                                      ? { ...item, taxPct: e.target.value }
                                      : item
                                  ),
                                }))
                              }
                              className="w-16 rounded border border-slate-300 px-2 py-1"
                            />
                          </td>
                          {canViewCosts && (
                            <td className="px-3 py-2.5">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={line.internalUnitCost}
                                onChange={(e) =>
                                  updateActiveAlt((alt) => ({
                                    ...alt,
                                    lines: alt.lines.map((item, idx) =>
                                      idx === lIdx
                                        ? { ...item, internalUnitCost: e.target.value }
                                        : item
                                    ),
                                  }))
                                }
                                placeholder="Cost"
                                className="w-24 rounded border border-amber-300 bg-amber-50/40 px-2 py-1"
                              />
                            </td>
                          )}
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                            {currencyCode} {lineTotal.toFixed(2)}
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            {activeAlt.lines.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveAlt((alt) => ({
                                    ...alt,
                                    lines: alt.lines.filter((_, idx) => idx !== lIdx),
                                  }))
                                }
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Charges & Totals Grid */}
            <div className="grid gap-5 lg:grid-cols-3">
              {/* Trade Charges */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Trade Charges & Incoterm Handling
                    </h3>
                    <p className="text-xs text-slate-500">
                      Only &quot;Separate&quot; charges are added into the customer total. Required charges cannot stay &quot;Awaiting Confirmation&quot; at approval.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCharge}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Charge
                  </button>
                </div>

                <div className="space-y-2">
                  {activeAlt.charges.map((charge, cIdx) => (
                    <div
                      key={charge.id}
                      className={`grid gap-2 rounded-lg border p-2.5 sm:grid-cols-12 ${
                        charge.isRequired &&
                        charge.handlingStatus === "awaiting_confirmation"
                          ? "border-amber-300 bg-amber-50/40"
                          : "border-slate-200 bg-slate-50/50"
                      }`}
                    >
                      <select
                        value={charge.chargeType}
                        onChange={(e) =>
                          updateActiveAlt((alt) => ({
                            ...alt,
                            charges: alt.charges.map((item, idx) =>
                              idx === cIdx
                                ? {
                                    ...item,
                                    chargeType: e.target.value as QuotationChargeType,
                                  }
                                : item
                            ),
                          }))
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-2"
                      >
                        {CHARGE_TYPES.map((ct) => (
                          <option key={ct} value={ct}>
                            {ct}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={charge.label}
                        onChange={(e) =>
                          updateActiveAlt((alt) => ({
                            ...alt,
                            charges: alt.charges.map((item, idx) =>
                              idx === cIdx ? { ...item, label: e.target.value } : item
                            ),
                          }))
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-4"
                      />

                      <select
                        value={charge.handlingStatus}
                        onChange={(e) =>
                          updateActiveAlt((alt) => ({
                            ...alt,
                            charges: alt.charges.map((item, idx) =>
                              idx === cIdx
                                ? {
                                    ...item,
                                    handlingStatus: e.target
                                      .value as ChargeHandlingStatus,
                                  }
                                : item
                            ),
                          }))
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-3"
                      >
                        {CHARGE_HANDLING_STATUSES.map((hs) => (
                          <option key={hs} value={hs}>
                            {hs.replace("_", " ")}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={charge.amount}
                        onChange={(e) =>
                          updateActiveAlt((alt) => ({
                            ...alt,
                            charges: alt.charges.map((item, idx) =>
                              idx === cIdx ? { ...item, amount: e.target.value } : item
                            ),
                          }))
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-2"
                      />

                      <div className="flex items-center justify-end gap-1 sm:col-span-1">
                        <input
                          type="checkbox"
                          checked={charge.isRequired}
                          title="Required to confirm before approval"
                          onChange={(e) =>
                            updateActiveAlt((alt) => ({
                              ...alt,
                              charges: alt.charges.map((item, idx) =>
                                idx === cIdx
                                  ? { ...item, isRequired: e.target.checked }
                                  : item
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveAlt((alt) => ({
                              ...alt,
                              charges: alt.charges.filter((_, idx) => idx !== cIdx),
                            }))
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Version Change Notes (saved into snapshot history)
                  </label>
                  <input
                    type="text"
                    value={changeNotes}
                    onChange={(e) => setChangeNotes(e.target.value)}
                    placeholder="Optional note explaining why this revision changed"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              {/* Deterministic Totals + Restricted Margin Drawer */}
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Option Totals (Code-Calculated)
                  </h3>
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <dt>Goods Gross Subtotal</dt>
                      <dd>
                        {currencyCode}{" "}
                        {computedActiveTotals.subtotalGross.toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Discounts</dt>
                      <dd>
                        -{currencyCode} {computedActiveTotals.totalDiscounts.toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <dt>Net Goods Subtotal</dt>
                      <dd>
                        {currencyCode}{" "}
                        {computedActiveTotals.netMerchandiseTotal.toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Separate Trade Charges</dt>
                      <dd>
                        {currencyCode}{" "}
                        {computedActiveTotals.separateChargesTotal.toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Tax Total</dt>
                      <dd>
                        {currencyCode} {computedActiveTotals.totalTaxes.toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                      <dt>Grand Total ({incoterm})</dt>
                      <dd>
                        {currencyCode} {computedActiveTotals.grandTotal.toFixed(2)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {canViewCosts && computedActiveTotals.internalMargin && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-amber-950">
                        Internal Margin Analysis
                      </h3>
                      <span className="rounded bg-amber-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        Restricted
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-amber-800">
                      Excluded automatically from Customer PDFs and AI email prompts.
                    </p>
                    <dl className="mt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between text-amber-900">
                        <dt>Total Internal Cost</dt>
                        <dd className="font-semibold">
                          {currencyCode}{" "}
                          {computedActiveTotals.internalMargin.totalInternalCost.toFixed(
                            2
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between text-amber-950">
                        <dt>Gross Profit</dt>
                        <dd className="font-bold">
                          {currencyCode}{" "}
                          {computedActiveTotals.internalMargin.grossProfit.toFixed(2)}
                        </dd>
                      </div>
                      <div className="flex justify-between text-amber-900">
                        <dt>Markup % (Cost-Based)</dt>
                        <dd className="font-semibold">
                          {computedActiveTotals.internalMargin.markupPct}%
                        </dd>
                      </div>
                      <div className="flex justify-between text-amber-900">
                        <dt>Gross Margin % (Revenue-Based)</dt>
                        <dd className="font-semibold">
                          {computedActiveTotals.internalMargin.grossMarginPct}%
                        </dd>
                      </div>
                    </dl>
                    {minGrossMarginPct !== null &&
                      computedActiveTotals.internalMargin.grossMarginPct !== null &&
                      computedActiveTotals.internalMargin.grossMarginPct < minGrossMarginPct && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-2 text-[11px] text-rose-900">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                          <span>
                            Below minimum margin floor ({minGrossMarginPct}%). Admin override with reason is required to approve.
                          </span>
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Record Buyer Acceptance Modal */}
      {showAcceptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Record Buyer Acceptance
              </h2>
              <button
                type="button"
                onClick={() => setShowAcceptModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Accepted Option *
                </label>
                <select
                  value={selectedAlternativeId}
                  onChange={(e) => setSelectedAlternativeId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {quotation.alternatives.map((alt) => (
                    <option key={alt.id} value={alt.id}>
                      {alt.label} ({quotation.currencyCode}{" "}
                      {alt.totals.grandTotal.toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Buyer PO Reference / Confirmation ID
                </label>
                <input
                  type="text"
                  value={acceptedPoRef}
                  onChange={(e) => setAcceptedPoRef(e.target.value)}
                  placeholder="e.g. PO-2026-441"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Acceptance Evidence Notes *
                </label>
                <textarea
                  rows={3}
                  value={acceptanceNotes}
                  onChange={(e) => setAcceptanceNotes(e.target.value)}
                  placeholder="Email confirmation date, WhatsApp sign-off details, deposit commitment..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAcceptModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={transitioning}
                  onClick={() =>
                    handleTransition("record_acceptance", {
                      accepted_po_ref: acceptedPoRef || null,
                      acceptance_evidence_notes: acceptanceNotes || null,
                      selected_alternative_id: selectedAlternativeId || null,
                    })
                  }
                  className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {transitioning ? "Recording..." : "Confirm Accepted"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
