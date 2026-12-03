"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PackageCheck,
  Plus,
  Search,
  ExternalLink,
  Truck,
  Calendar,
  ArrowRight,
  Trash2,
} from "lucide-react";
import { SampleRequestSummary } from "@/lib/services/samples";
import {
  COURIER_PROVIDERS,
  COURIER_PROVIDER_LABELS,
  CourierProvider,
  SAMPLE_STATUS_LABELS,
  SAMPLE_STATUSES,
  SampleStatus,
} from "@/lib/validation/samples";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

export interface DealOption {
  id: string;
  name: string;
  companyName: string | null;
}

interface SamplesListViewProps {
  initialSamples: SampleRequestSummary[];
  dealOptions: DealOption[];
}

export function getSampleStatusBadgeVariant(
  status: SampleStatus
): "default" | "secondary" | "outline" | "success" | "warning" | "danger" | "info" {
  switch (status) {
    case "completed":
      return "success";
    case "received":
      return "info";
    case "dispatched":
      return "default";
    case "feedback_pending":
    case "preparing":
      return "warning";
    case "cancelled":
      return "danger";
    default:
      return "outline";
  }
}

export function SamplesListView({ initialSamples, dealOptions }: SamplesListViewProps) {
  const router = useRouter();
  const [samples, setSamples] = React.useState<SampleRequestSummary[]>(initialSamples);
  const [statusFilter, setStatusFilter] = React.useState<SampleStatus | "all">("all");
  const [search, setSearch] = React.useState("");

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [dealId, setDealId] = React.useState(dealOptions[0]?.id || "");
  const [recipientName, setRecipientName] = React.useState("");
  const [recipientCompany, setRecipientCompany] = React.useState("");
  const [recipientAddress, setRecipientAddress] = React.useState("");
  const [recipientPhone, setRecipientPhone] = React.useState("");
  const [recipientEmail, setRecipientEmail] = React.useState("");
  const [requestedDispatchDate, setRequestedDispatchDate] = React.useState("");
  const [courierProvider, setCourierProvider] = React.useState<CourierProvider>("dhl");
  const [trackingNumber, setTrackingNumber] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [items, setItems] = React.useState<
    Array<{ product_name: string; sku_code: string; pack_size: string; quantity: string; unit: string }>
  >([{ product_name: "", sku_code: "", pack_size: "", quantity: "2", unit: "cartons" }]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const filteredSamples = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    return samples.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.referenceCode} ${s.recipientName} ${s.recipientCompany || ""} ${s.dealName || ""} ${s.trackingNumber || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [samples, statusFilter, search]);

  const handleCreateSample = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validItems = items.filter((it) => it.product_name.trim().length > 0);
    if (!dealId) {
      setFormError("Please select an opportunity deal.");
      return;
    }
    if (validItems.length === 0) {
      setFormError("Please include at least one sample product item.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/samples", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deal_id: dealId,
          recipient_name: recipientName.trim(),
          recipient_company: recipientCompany.trim() || null,
          recipient_address: recipientAddress.trim(),
          recipient_phone: recipientPhone.trim() || null,
          recipient_email: recipientEmail.trim() || null,
          requested_dispatch_date: requestedDispatchDate || null,
          courier_provider: courierProvider,
          tracking_number: trackingNumber.trim() || null,
          notes: notes.trim() || null,
          items: validItems.map((it) => ({
            product_name: it.product_name.trim(),
            sku_code: it.sku_code.trim() || null,
            pack_size: it.pack_size.trim() || null,
            quantity: Number(it.quantity) || 1,
            unit: it.unit.trim() || "packs",
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to create sample request");
      }

      setIsCreateOpen(false);
      if (json.data?.sample?.id) {
        router.push(`/app/samples/${json.data.sample.id}`);
      } else {
        const listRes = await fetch("/api/samples");
        if (listRes.ok) {
          const listJson = await listRes.json();
          setSamples(listJson.data.samples || []);
        }
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to create sample request");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <PackageCheck className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Samples & Buyer Feedback
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Track export sample dispatches, courier tracking references, and per-product buyer evaluation feedback.
          </p>
        </div>

        <Button
          onClick={() => {
            setFormError(null);
            setIsCreateOpen(true);
          }}
          disabled={dealOptions.length === 0}
          className="gap-1.5 shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Sample Request
        </Button>
      </div>

      {/* Status Queue Pills */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors ${
              statusFilter === "all"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
            }`}
          >
            All ({samples.length})
          </button>
          {SAMPLE_STATUSES.map((st) => {
            const count = samples.filter((s) => s.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors ${
                  statusFilter === st
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
                }`}
              >
                {SAMPLE_STATUS_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-text-muted absolute start-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by sample ref, buyer, deal, or tracking #..."
            className="ps-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Samples List */}
      {filteredSamples.length === 0 ? (
        <EmptyState
          icon={<PackageCheck className="h-6 w-6" />}
          title="No sample requests found"
          description={
            dealOptions.length === 0
              ? "Create an opportunity in your Sales Pipeline first before dispatching product samples."
              : "Log a new sample dispatch request to track courier progress and per-product buyer evaluation."
          }
          action={
            dealOptions.length > 0 ? (
              <Button type="button" onClick={() => setIsCreateOpen(true)} className="gap-1.5">
                <Plus className="h-4 w-4" />
                New Sample Request
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredSamples.map((s) => (
            <Card key={s.id} className="p-4 border-border bg-surface hover:border-primary/40 transition-colors">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/app/samples/${s.id}`}
                      className="font-mono text-xs font-bold text-primary hover:underline"
                    >
                      {s.referenceCode}
                    </Link>
                    <Badge variant={getSampleStatusBadgeVariant(s.status)} className="text-[10px]">
                      {s.statusLabel}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] tabular-nums">
                      {s.itemCount} {s.itemCount === 1 ? "SKU" : "SKUs"}
                    </Badge>
                    {s.dealName && (
                      <Link
                        href={`/app/deals/${s.dealId}`}
                        className="text-xs font-semibold text-text-primary hover:text-primary truncate"
                      >
                        • {s.dealName}
                      </Link>
                    )}
                  </div>

                  <div className="text-xs text-text-secondary flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      Recipient: <strong className="text-text-primary">{s.recipientName}</strong>
                      {s.recipientCompany ? ` (${s.recipientCompany})` : ""}
                    </span>
                    <span className="truncate max-w-md text-text-muted">{s.recipientAddress}</span>
                  </div>

                  <div className="text-[11px] text-text-muted flex flex-wrap items-center gap-4 pt-0.5">
                    <span className="flex items-center gap-1">
                      <Truck className="h-3 w-3" />
                      {COURIER_PROVIDER_LABELS[s.courierProvider]}
                      {s.trackingNumber ? `: ${s.trackingNumber}` : ""}
                    </span>
                    {s.trackingUrl && (
                      <a
                        href={s.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Track Shipment
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {s.requestedDispatchDate && (
                      <span className="flex items-center gap-1 tabular-nums">
                        <Calendar className="h-3 w-3" />
                        Req Dispatch: {s.requestedDispatchDate}
                      </span>
                    )}
                    {s.actualDispatchDate && (
                      <span className="text-success font-medium tabular-nums">
                        Sent: {s.actualDispatchDate}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {s.nextAction && (
                    <div className="hidden xl:block text-end max-w-xs">
                      <span className="text-[10px] uppercase tracking-wider text-text-muted block">
                        Next Action
                      </span>
                      <span className="text-xs font-medium text-text-primary truncate block">
                        {s.nextAction}
                      </span>
                    </div>
                  )}
                  <Link href={`/app/samples/${s.id}`}>
                    <Button variant="outline" size="sm" className="gap-1 text-xs">
                      Open Workspace
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* MODAL: NEW SAMPLE REQUEST */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleCreateSample}>
            <DialogHeader>
              <DialogTitle>New Export Sample Request</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-3 text-xs">
              {formError && (
                <div className="rounded-md bg-destructive/10 p-3 text-destructive">{formError}</div>
              )}

              <FormField label="Opportunity Deal" required>
                <select
                  value={dealId}
                  onChange={(e) => setDealId(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                  required
                >
                  {dealOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.companyName ? `(${d.companyName})` : ""}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Recipient Contact Name" required>
                  <Input
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. Klaus Weber"
                    required
                  />
                </FormField>
                <FormField label="Recipient Company">
                  <Input
                    value={recipientCompany}
                    onChange={(e) => setRecipientCompany(e.target.value)}
                    placeholder="e.g. Bavaria Food Imports"
                  />
                </FormField>
              </div>

              <FormField label="Courier Delivery Address" required>
                <Input
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  placeholder="Street, Building, City, Postal Code, Country"
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Recipient Phone">
                  <Input
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="+49..."
                  />
                </FormField>
                <FormField label="Recipient Email">
                  <Input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="buyer@company.com"
                  />
                </FormField>
                <FormField label="Requested Dispatch Date">
                  <Input
                    type="date"
                    value={requestedDispatchDate}
                    onChange={(e) => setRequestedDispatchDate(e.target.value)}
                    className="tabular-nums"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Courier Provider">
                  <select
                    value={courierProvider}
                    onChange={(e) => setCourierProvider(e.target.value as CourierProvider)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                  >
                    {COURIER_PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {COURIER_PROVIDER_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Tracking Reference (Optional)">
                  <Input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="AWB / Waybill #"
                    className="font-mono"
                  />
                </FormField>
              </div>

              {/* Sample Items */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-text-primary">Sample Products Included</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        { product_name: "", sku_code: "", pack_size: "", quantity: "1", unit: "packs" },
                      ])
                    }
                    className="h-7 text-[11px] gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Add SKU
                  </Button>
                </div>

                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      value={it.product_name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, product_name: e.target.value } : x))
                        )
                      }
                      placeholder="Product Name *"
                      className="col-span-5 text-xs"
                      required
                    />
                    <Input
                      value={it.pack_size}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, pack_size: e.target.value } : x))
                        )
                      }
                      placeholder="Pack (500g)"
                      className="col-span-2 text-xs"
                    />
                    <Input
                      type="number"
                      min={0.1}
                      step="0.1"
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x))
                        )
                      }
                      placeholder="Qty"
                      className="col-span-2 text-xs tabular-nums"
                    />
                    <Input
                      value={it.unit}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x))
                        )
                      }
                      placeholder="Unit"
                      className="col-span-2 text-xs"
                    />
                    <div className="col-span-1 flex justify-end">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-danger hover:bg-danger/10 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <FormField label="Sample Dispatch Instructions / Notes">
                <Textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Include COA/Halal copies inside carton, customs invoice declaration notes..."
                />
              </FormField>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating..." : "Create Sample Request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
