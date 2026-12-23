"use client";

import * as React from "react";
import {
  Package,
  Plus,
  Trash2,
  MapPin,
  Ship,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Save,
  BookOpen,
} from "lucide-react";
import { BuyerBriefRecord } from "@/lib/services/buyer-briefs";
import { BUYING_PRIORITIES, BuyingPriority } from "@/lib/validation/buyer-briefs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { Alert } from "@/components/ui/alert";

export interface ApprovedProductChoice {
  id: string;
  title: string;
  skuCode: string | null;
  content: string;
}

interface EditableBriefItem {
  localId: string;
  knowledgeItemId: string | null;
  skuCode: string;
  productName: string;
  qualityGrade: string;
  specifications: string;
  packagingFormat: string;
  packSize: string;
  unitsPerCase: string;
  labelLanguage: string;
  initialOrderQty: string;
  initialQtyUnit: string;
  annualVolumeQty: string;
  annualVolumeUnit: string;
  forecastNotes: string;
  targetPriceValue: string;
  targetPriceCurrency: string;
  lineNotes: string;
}

interface BuyerBriefPanelProps {
  dealId: string;
  initialBrief: BuyerBriefRecord | null;
  defaultCurrency?: string;
  canEdit: boolean;
  approvedProducts?: ApprovedProductChoice[];
  onBriefSaved?: (brief: BuyerBriefRecord) => void;
}

function createEmptyLine(defaultCurrency = "USD"): EditableBriefItem {
  return {
    localId: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    knowledgeItemId: null,
    skuCode: "",
    productName: "",
    qualityGrade: "",
    specifications: "",
    packagingFormat: "",
    packSize: "",
    unitsPerCase: "",
    labelLanguage: "",
    initialOrderQty: "",
    initialQtyUnit: "cartons",
    annualVolumeQty: "",
    annualVolumeUnit: "metric tons",
    forecastNotes: "",
    targetPriceValue: "",
    targetPriceCurrency: defaultCurrency,
    lineNotes: "",
  };
}

export function BuyerBriefPanel({
  dealId,
  initialBrief,
  defaultCurrency = "USD",
  canEdit,
  approvedProducts = [],
  onBriefSaved,
}: BuyerBriefPanelProps) {
  const [title, setTitle] = React.useState(initialBrief?.title || "Export Buyer Brief");
  const [destinationCountry, setDestinationCountry] = React.useState(
    initialBrief?.destinationCountry || ""
  );
  const [destinationPort, setDestinationPort] = React.useState(
    initialBrief?.destinationPort || ""
  );
  const [requestedIncoterm, setRequestedIncoterm] = React.useState(
    initialBrief?.requestedIncoterm || ""
  );
  const [requestedShippingTiming, setRequestedShippingTiming] = React.useState(
    initialBrief?.requestedShippingTiming || ""
  );
  const [currentSupplier, setCurrentSupplier] = React.useState(
    initialBrief?.currentSupplier || ""
  );
  const [reasonForSwitch, setReasonForSwitch] = React.useState(
    initialBrief?.reasonForSwitch || ""
  );
  const [buyingPriority, setBuyingPriority] = React.useState<BuyingPriority>(
    initialBrief?.buyingPriority || "medium"
  );
  const [missingInfo, setMissingInfo] = React.useState<string[]>(initialBrief?.missingInfo || []);
  const [newMissingInput, setNewMissingInput] = React.useState("");
  const [generalNotes, setGeneralNotes] = React.useState(initialBrief?.generalNotes || "");
  const [nextAction, setNextAction] = React.useState(initialBrief?.nextAction || "");
  const [nextActionDueDate, setNextActionDueDate] = React.useState(
    initialBrief?.nextActionDueAt ? initialBrief.nextActionDueAt.slice(0, 10) : ""
  );

  const [items, setItems] = React.useState<EditableBriefItem[]>(() => {
    if (initialBrief?.items && initialBrief.items.length > 0) {
      return initialBrief.items.map((it) => ({
        localId: it.id,
        knowledgeItemId: it.knowledgeItemId,
        skuCode: it.skuCode || "",
        productName: it.productName,
        qualityGrade: it.qualityGrade || "",
        specifications: it.specifications || "",
        packagingFormat: it.packagingFormat || "",
        packSize: it.packSize || "",
        unitsPerCase: it.unitsPerCase !== null ? String(it.unitsPerCase) : "",
        labelLanguage: it.labelLanguage || "",
        initialOrderQty: it.initialOrderQty !== null ? String(it.initialOrderQty) : "",
        initialQtyUnit: it.initialQtyUnit || "",
        annualVolumeQty: it.annualVolumeQty !== null ? String(it.annualVolumeQty) : "",
        annualVolumeUnit: it.annualVolumeUnit || "",
        forecastNotes: it.forecastNotes || "",
        targetPriceValue: it.targetPriceValue !== null ? String(it.targetPriceValue) : "",
        targetPriceCurrency: it.targetPriceCurrency || defaultCurrency,
        lineNotes: it.lineNotes || "",
      }));
    }
    return [createEmptyLine(defaultCurrency)];
  });

  const [isSaving, setIsSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "danger"; text: string } | null>(
    null
  );

  const handleAddMissingTag = () => {
    const val = newMissingInput.trim();
    if (!val) return;
    if (!missingInfo.includes(val)) {
      setMissingInfo((prev) => [...prev, val]);
    }
    setNewMissingInput("");
  };

  const handleUpdateLine = (localId: string, patch: Partial<EditableBriefItem>) => {
    setItems((prev) => prev.map((it) => (it.localId === localId ? { ...it, ...patch } : it)));
  };

  const handlePickApprovedProduct = (localId: string, knowledgeId: string) => {
    const prod = approvedProducts.find((p) => p.id === knowledgeId);
    if (!prod) return;
    handleUpdateLine(localId, {
      knowledgeItemId: prod.id,
      productName: prod.title,
      skuCode: prod.skuCode || "",
      specifications: prod.content.slice(0, 400),
    });
  };

  const handleSaveBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const validItems = items.filter((it) => it.productName.trim().length > 0);
    if (validItems.length === 0) {
      setFeedback({
        type: "danger",
        text: "Please enter at least one product line in the Buyer Brief.",
      });
      return;
    }

    setIsSaving(true);
    setFeedback(null);

    try {
      const payload = {
        title: title.trim() || "Export Buyer Brief",
        destination_country: destinationCountry.trim().toUpperCase() || null,
        destination_port: destinationPort.trim() || null,
        requested_incoterm: requestedIncoterm.trim().toUpperCase() || null,
        requested_shipping_timing: requestedShippingTiming.trim() || null,
        current_supplier: currentSupplier.trim() || null,
        reason_for_switch: reasonForSwitch.trim() || null,
        buying_priority: buyingPriority,
        missing_info: missingInfo,
        general_notes: generalNotes.trim() || null,
        next_action: nextAction.trim() || null,
        next_action_due_at: nextActionDueDate || null,
        items: validItems.map((it) => ({
          knowledge_item_id: it.knowledgeItemId || null,
          sku_code: it.skuCode.trim() || null,
          product_name: it.productName.trim(),
          quality_grade: it.qualityGrade.trim() || null,
          specifications: it.specifications.trim() || null,
          packaging_format: it.packagingFormat.trim() || null,
          pack_size: it.packSize.trim() || null,
          units_per_case: it.unitsPerCase ? Number(it.unitsPerCase) : null,
          label_language: it.labelLanguage.trim() || null,
          initial_order_qty: it.initialOrderQty ? Number(it.initialOrderQty) : null,
          initial_qty_unit: it.initialQtyUnit.trim() || null,
          annual_volume_qty: it.annualVolumeQty ? Number(it.annualVolumeQty) : null,
          annual_volume_unit: it.annualVolumeUnit.trim() || null,
          forecast_notes: it.forecastNotes.trim() || null,
          target_price_value: it.targetPriceValue ? Number(it.targetPriceValue) : null,
          target_price_currency:
            it.targetPriceValue && it.targetPriceCurrency.trim().length === 3
              ? it.targetPriceCurrency.trim().toUpperCase()
              : null,
          line_notes: it.lineNotes.trim() || null,
        })),
      };

      const res = await fetch(`/api/deals/${dealId}/brief`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save buyer brief");
      }

      setFeedback({
        type: "success",
        text: "Multi-line Buyer Brief saved cleanly.",
      });
      if (json.data?.brief && onBriefSaved) {
        onBriefSaved(json.data.brief);
      }
    } catch (err: unknown) {
      setFeedback({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to save buyer brief",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveBrief} className="space-y-6">
      {/* Explicit Separation: Unconfirmed Buyer Request vs Company Commitments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 border-warning/40 bg-warning/5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Buyer Request Brief (Unconfirmed Customer Input)</span>
          </div>
          <p className="text-[11px] text-text-secondary">
            Target prices, requested Incoterms, label languages, and initial/annual forecasts below reflect what the buyer asked for—not a binding company quote or production commitment.
          </p>
        </Card>

        <Card className="p-4 border-success/40 bg-success/5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-success">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Company-Approved Commitments</span>
          </div>
          <p className="text-[11px] text-text-secondary">
            Official unit pricing, confirmed lead times, artwork locks, and delivery dates only take effect once recorded in an Approved Quotation, Artwork, or Order.
          </p>
        </Card>
      </div>

      {feedback && (
        <Alert variant={feedback.type === "success" ? "success" : "danger"}>
          <p className="text-xs">{feedback.text}</p>
        </Alert>
      )}

      {/* Logistics, Competitive Context & Next Action */}
      <Card className="p-5 space-y-5 border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <Ship className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-bold text-text-primary">
              Export Logistics, Commercial Context & Next Action
            </h3>
          </div>
          {!canEdit && (
            <Badge variant="outline" className="text-[10px] gap-1">
              <Lock className="h-3 w-3" />
              Read-Only
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <FormField label="Destination Country (ISO 2-letter)">
            <Input
              value={destinationCountry}
              onChange={(e) => setDestinationCountry(e.target.value.toUpperCase().slice(0, 2))}
              disabled={!canEdit}
              placeholder="e.g. DE, AE, SA"
              maxLength={2}
              className="text-xs font-mono uppercase"
            />
          </FormField>

          <FormField label="Named Port / Delivery Place">
            <div className="relative">
              <MapPin className="h-3.5 w-3.5 text-text-muted absolute start-2.5 top-2.5" />
              <Input
                value={destinationPort}
                onChange={(e) => setDestinationPort(e.target.value)}
                disabled={!canEdit}
                placeholder="e.g. Jebel Ali / Hamburg Port"
                className="ps-8 text-xs"
              />
            </div>
          </FormField>

          <FormField label="Requested Incoterm">
            <select
              value={requestedIncoterm}
              onChange={(e) => setRequestedIncoterm(e.target.value)}
              disabled={!canEdit}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
            >
              <option value="">Not specified</option>
              <option value="EXW">EXW</option>
              <option value="FOB">FOB</option>
              <option value="CFR">CFR</option>
              <option value="CIF">CIF</option>
              <option value="CPT">CPT</option>
              <option value="CIP">CIP</option>
              <option value="DDP">DDP</option>
            </select>
          </FormField>
        </div>

        {/* Progressive disclosure: keep the 5 core items scannable, tuck the rest under More details */}
        <details className="rounded-control border border-border/70 bg-surface-subtle/40 px-4 py-3 text-xs space-y-4">
          <summary className="cursor-pointer select-none font-semibold text-text-primary hover:text-primary">
            More details (shipping window, supplier context, missing info &amp; notes)
          </summary>

          <div className="pt-3 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <FormField label="Brief Title">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={!canEdit}
                  className="text-xs"
                />
              </FormField>

              <FormField label="Buying Priority">
                <select
                  value={buyingPriority}
                  onChange={(e) => setBuyingPriority(e.target.value as BuyingPriority)}
                  disabled={!canEdit}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                >
                  {BUYING_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p.toUpperCase()}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Next Action">
                <Input
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  disabled={!canEdit}
                  placeholder="e.g. Confirm carton specs & FOB price"
                  className="text-xs"
                />
              </FormField>

              <FormField label="Next Action Deadline">
                <Input
                  type="date"
                  value={nextActionDueDate}
                  onChange={(e) => setNextActionDueDate(e.target.value)}
                  disabled={!canEdit}
                  className="text-xs tabular-nums"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <FormField label="Requested Shipping Timing">
                <Input
                  value={requestedShippingTiming}
                  onChange={(e) => setRequestedShippingTiming(e.target.value)}
                  disabled={!canEdit}
                  placeholder="e.g. Q1 trial, monthly containers"
                  className="text-xs"
                />
              </FormField>

              <FormField label="Current Supplier (Optional)">
                <Input
                  value={currentSupplier}
                  onChange={(e) => setCurrentSupplier(e.target.value)}
                  disabled={!canEdit}
                  placeholder="Existing exporter / origin if buyer shared"
                  className="text-xs"
                />
              </FormField>

              <FormField label="Reason for Considering Switch (Optional)">
                <Input
                  value={reasonForSwitch}
                  onChange={(e) => setReasonForSwitch(e.target.value)}
                  disabled={!canEdit}
                  placeholder="e.g. Lead time, private-label support, pricing"
                  className="text-xs"
                />
              </FormField>
            </div>

            {/* Missing Information Checklist */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <label className="text-xs font-semibold text-text-primary block">
                Missing Info Checklist ({missingInfo.length} open gaps)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {missingInfo.length === 0 ? (
                  <span className="text-[11px] text-success font-medium">
                    No missing commercial requirements flagged.
                  </span>
                ) : (
                  missingInfo.map((tag) => (
                    <Badge key={tag} variant="warning" className="text-[11px] gap-1.5">
                      <span>{tag}</span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setMissingInfo((prev) => prev.filter((x) => x !== tag))}
                          className="hover:text-danger font-bold"
                          aria-label={`Remove ${tag}`}
                        >
                          &times;
                        </button>
                      )}
                    </Badge>
                  ))
                )}
              </div>
              {canEdit && (
                <div className="flex gap-2 max-w-md pt-1">
                  <Input
                    value={newMissingInput}
                    onChange={(e) => setNewMissingInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddMissingTag();
                      }
                    }}
                    placeholder="Add missing info gap (e.g. Port of discharge, Barcode EAN)..."
                    className="text-xs h-8"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddMissingTag} className="h-8 text-xs">
                    Add Gap
                  </Button>
                </div>
              )}
            </div>

            <FormField label="General Inquiry Notes">
              <Textarea
                rows={2}
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                disabled={!canEdit}
                placeholder="Overall commercial context or palletization constraints..."
                className="text-xs"
              />
            </FormField>
          </div>
        </details>
      </Card>

      {/* Multi-Product SKU Lines */}
      <Card className="p-5 space-y-4 border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-bold text-text-primary">
              Requested Product Lines ({items.length})
            </h3>
          </div>
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setItems((prev) => [...prev, createEmptyLine(defaultCurrency)])}
              className="gap-1 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Product Line
            </Button>
          )}
        </div>

        <div className="space-y-4">
          {items.map((line, idx) => (
            <div
              key={line.localId}
              className="rounded-card border border-border bg-surface-subtle p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    Line #{idx + 1}
                  </Badge>
                  {line.skuCode && (
                    <span className="font-mono text-[11px] text-text-muted">SKU: {line.skuCode}</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {canEdit && approvedProducts.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-primary" />
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handlePickApprovedProduct(line.localId, e.target.value);
                        }}
                        className="rounded border border-input bg-surface px-2 py-1 text-[11px]"
                      >
                        <option value="">Prefill from Knowledge Library...</option>
                        {approvedProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} {p.skuCode ? `(${p.skuCode})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {canEdit && items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setItems((prev) => prev.filter((x) => x.localId !== line.localId))
                      }
                      className="h-7 px-2 text-danger hover:bg-danger/10"
                      title="Remove line"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <FormField label="Product Name" required>
                  <Input
                    value={line.productName}
                    onChange={(e) => handleUpdateLine(line.localId, { productName: e.target.value })}
                    disabled={!canEdit}
                    placeholder="Product / SKU description"
                    required
                    className="text-xs"
                  />
                </FormField>

                <FormField label="Tenant SKU Code">
                  <Input
                    value={line.skuCode}
                    onChange={(e) => handleUpdateLine(line.localId, { skuCode: e.target.value })}
                    disabled={!canEdit}
                    placeholder="Optional SKU"
                    className="text-xs font-mono"
                  />
                </FormField>

                <FormField label="Quality Grade / Blend">
                  <Input
                    value={line.qualityGrade}
                    onChange={(e) => handleUpdateLine(line.localId, { qualityGrade: e.target.value })}
                    disabled={!canEdit}
                    placeholder="e.g. Grade A / 100% Standard"
                    className="text-xs"
                  />
                </FormField>

                <FormField label="Label Language">
                  <Input
                    value={line.labelLanguage}
                    onChange={(e) => handleUpdateLine(line.localId, { labelLanguage: e.target.value })}
                    disabled={!canEdit}
                    placeholder="e.g. EN / AR / DE bilingual"
                    className="text-xs"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <FormField label="Packaging Format">
                  <Input
                    value={line.packagingFormat}
                    onChange={(e) =>
                      handleUpdateLine(line.localId, { packagingFormat: e.target.value })
                    }
                    disabled={!canEdit}
                    placeholder="e.g. Pillow pack, Tin, Carton"
                    className="text-xs"
                  />
                </FormField>

                <FormField label="Pack Size">
                  <Input
                    value={line.packSize}
                    onChange={(e) => handleUpdateLine(line.localId, { packSize: e.target.value })}
                    disabled={!canEdit}
                    placeholder="e.g. 500g, 1L, 25kg"
                    className="text-xs"
                  />
                </FormField>

                <FormField label="Units / Case">
                  <Input
                    type="number"
                    min={1}
                    value={line.unitsPerCase}
                    onChange={(e) => handleUpdateLine(line.localId, { unitsPerCase: e.target.value })}
                    disabled={!canEdit}
                    placeholder="e.g. 20"
                    className="text-xs tabular-nums"
                  />
                </FormField>

                <FormField label="Buyer Target Price (Optional)">
                  <div className="flex gap-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      value={line.targetPriceValue}
                      onChange={(e) =>
                        handleUpdateLine(line.localId, { targetPriceValue: e.target.value })
                      }
                      disabled={!canEdit}
                      placeholder="Target"
                      className="text-xs tabular-nums"
                    />
                    <Input
                      value={line.targetPriceCurrency}
                      onChange={(e) =>
                        handleUpdateLine(line.localId, {
                          targetPriceCurrency: e.target.value.toUpperCase().slice(0, 3),
                        })
                      }
                      disabled={!canEdit}
                      maxLength={3}
                      className="w-16 text-xs font-mono uppercase"
                    />
                  </div>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <FormField label="Initial Order Qty">
                  <div className="flex gap-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      value={line.initialOrderQty}
                      onChange={(e) =>
                        handleUpdateLine(line.localId, { initialOrderQty: e.target.value })
                      }
                      disabled={!canEdit}
                      placeholder="Qty"
                      className="text-xs tabular-nums"
                    />
                    <Input
                      value={line.initialQtyUnit}
                      onChange={(e) =>
                        handleUpdateLine(line.localId, { initialQtyUnit: e.target.value })
                      }
                      disabled={!canEdit}
                      placeholder="Unit"
                      className="w-24 text-xs"
                    />
                  </div>
                </FormField>

                <FormField label="Annual Volume Potential">
                  <div className="flex gap-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      value={line.annualVolumeQty}
                      onChange={(e) =>
                        handleUpdateLine(line.localId, { annualVolumeQty: e.target.value })
                      }
                      disabled={!canEdit}
                      placeholder="Annual"
                      className="text-xs tabular-nums"
                    />
                    <Input
                      value={line.annualVolumeUnit}
                      onChange={(e) =>
                        handleUpdateLine(line.localId, { annualVolumeUnit: e.target.value })
                      }
                      disabled={!canEdit}
                      placeholder="Unit"
                      className="w-24 text-xs"
                    />
                  </div>
                </FormField>

                <FormField label="Specifications / Cert Notes">
                  <Input
                    value={line.specifications}
                    onChange={(e) =>
                      handleUpdateLine(line.localId, { specifications: e.target.value })
                    }
                    disabled={!canEdit}
                    placeholder="Technical requirements..."
                    className="text-xs"
                  />
                </FormField>

                <FormField label="Forecast / Seasonality Notes">
                  <Input
                    value={line.forecastNotes}
                    onChange={(e) =>
                      handleUpdateLine(line.localId, { forecastNotes: e.target.value })
                    }
                    disabled={!canEdit}
                    placeholder="e.g. 2 containers/month after Q2"
                    className="text-xs"
                  />
                </FormField>
              </div>
            </div>
          ))}
        </div>

        {canEdit && (
          <div className="flex justify-end pt-3 border-t">
            <Button type="submit" disabled={isSaving} className="gap-1.5">
              <Save className="h-4 w-4" />
              {isSaving ? "Saving Buyer Brief..." : "Save Multi-Line Buyer Brief"}
            </Button>
          </div>
        )}
      </Card>
    </form>
  );
}
