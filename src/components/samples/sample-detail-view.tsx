"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  PackageCheck,
  Truck,
  ExternalLink,
  Save,
  MessageSquarePlus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { Role } from "@/lib/auth/permissions";
import { SampleRequestDetail } from "@/lib/services/samples";
import {
  COURIER_PROVIDERS,
  COURIER_PROVIDER_LABELS,
  CourierProvider,
  SAMPLE_FEEDBACK_RATINGS,
  SAMPLE_STATUS_LABELS,
  SAMPLE_STATUSES,
  SampleFeedbackRating,
  SampleStatus,
} from "@/lib/validation/samples";
import { getSampleStatusBadgeVariant } from "@/components/samples/samples-list-view";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { Alert } from "@/components/ui/alert";

interface SampleDetailViewProps {
  initialSample: SampleRequestDetail;
  currentUserId: string;
  currentUserRole: Role;
}

export function SampleDetailView({
  initialSample,
  currentUserId,
  currentUserRole,
}: SampleDetailViewProps) {
  const router = useRouter();
  const [sample, setSample] = React.useState<SampleRequestDetail>(initialSample);

  const canEdit =
    currentUserRole === "admin" ||
    currentUserRole === "manager" ||
    sample.ownerUserId === currentUserId;

  // Dispatch & Status Form State
  const [status, setStatus] = React.useState<SampleStatus>(sample.status);
  const [courierProvider, setCourierProvider] = React.useState<CourierProvider>(sample.courierProvider);
  const [trackingNumber, setTrackingNumber] = React.useState(sample.trackingNumber || "");
  const [actualDispatchDate, setActualDispatchDate] = React.useState(sample.actualDispatchDate || "");
  const [receivedDate, setReceivedDate] = React.useState(sample.receivedDate || "");
  const [nextAction, setNextAction] = React.useState(sample.nextAction || "");
  const [nextActionDueDate, setNextActionDueDate] = React.useState(
    sample.nextActionDueAt ? sample.nextActionDueAt.slice(0, 10) : ""
  );
  const [notes, setNotes] = React.useState(sample.notes || "");

  // Feedback Form State
  const [selectedItemId, setSelectedItemId] = React.useState<string>("");
  const [rating, setRating] = React.useState<SampleFeedbackRating>("approved");
  const [score, setScore] = React.useState<string>("5");
  const [feedbackNotes, setFeedbackNotes] = React.useState("");
  const [requestedChanges, setRequestedChanges] = React.useState("");
  const [advanceStatusOnFeedback, setAdvanceStatusOnFeedback] = React.useState<SampleStatus | "">(
    ""
  );

  const [isSaving, setIsSaving] = React.useState(false);
  const [isSavingFeedback, setIsSavingFeedback] = React.useState(false);
  const [isDraftingFollowup, setIsDraftingFollowup] = React.useState(false);
  const [feedbackBanner, setFeedbackBanner] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  const handleSaveLogistics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setIsSaving(true);
    setFeedbackBanner(null);

    try {
      const res = await fetch(`/api/samples/${sample.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          courier_provider: courierProvider,
          tracking_number: trackingNumber.trim() || null,
          actual_dispatch_date: actualDispatchDate || null,
          received_date: receivedDate || null,
          next_action: nextAction.trim() || null,
          next_action_due_at: nextActionDueDate || null,
          notes: notes.trim() || null,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to update sample tracking");
      }
      setSample(json.data.sample);
      setFeedbackBanner({ type: "success", text: "Sample status and courier tracking saved." });
    } catch (err: unknown) {
      setFeedbackBanner({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to save sample tracking",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !feedbackNotes.trim()) return;
    setIsSavingFeedback(true);
    setFeedbackBanner(null);

    try {
      const res = await fetch(`/api/samples/${sample.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sample_request_item_id: selectedItemId || null,
          rating,
          score: score ? Number(score) : null,
          feedback_notes: feedbackNotes.trim(),
          requested_changes: requestedChanges.trim() || null,
          next_status: advanceStatusOnFeedback || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to record buyer feedback");
      }

      setSample(json.data.sample);
      setStatus(json.data.sample.status);
      setFeedbackNotes("");
      setRequestedChanges("");
      setAdvanceStatusOnFeedback("");
      setFeedbackBanner({ type: "success", text: "Per-product buyer feedback recorded." });
    } catch (err: unknown) {
      setFeedbackBanner({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to record buyer feedback",
      });
    } finally {
      setIsSavingFeedback(false);
    }
  };

  const handlePrepareFollowupDraft = async () => {
    if (!canEdit) return;
    setIsDraftingFollowup(true);
    setFeedbackBanner(null);

    try {
      const res = await fetch(`/api/samples/${sample.id}/draft-followup`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to prepare follow-up draft");
      }
      router.push(`/app/email-drafts/${json.data.draftId}`);
    } catch (err: unknown) {
      setFeedbackBanner({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to prepare AI follow-up draft",
      });
      setIsDraftingFollowup(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/app/samples"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Samples Queue
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {sample.trackingUrl && (
            <a
              href={sample.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-button border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-muted"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open {COURIER_PROVIDER_LABELS[sample.courierProvider]} Tracking
            </a>
          )}
          {canEdit && (
            <Button
              type="button"
              size="sm"
              disabled={isDraftingFollowup}
              onClick={handlePrepareFollowupDraft}
              className="gap-1.5 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isDraftingFollowup
                ? "Preparing Draft..."
                : "Draft AI Sample Follow-up (Confirm Before Send)"}
            </Button>
          )}
        </div>
      </div>

      {/* Header Summary Card */}
      <Card className="p-5 border-border bg-surface space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <PackageCheck className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold font-mono text-text-primary">{sample.referenceCode}</h1>
            <Badge variant={getSampleStatusBadgeVariant(sample.status)} className="text-xs">
              {sample.statusLabel}
            </Badge>
          </div>
          {!canEdit && (
            <Badge variant="outline" className="text-xs gap-1">
              <Lock className="h-3 w-3" />
              Read-Only (Owned by {sample.ownerName || "colleague"})
            </Badge>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t text-xs">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">
              Linked Opportunity
            </span>
            <Link
              href={`/app/deals/${sample.dealId}`}
              className="font-semibold text-primary hover:underline"
            >
              {sample.dealName || "View Opportunity"}
            </Link>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">
              Recipient & Delivery Address
            </span>
            <div className="font-semibold text-text-primary">
              {sample.recipientName} {sample.recipientCompany ? `(${sample.recipientCompany})` : ""}
            </div>
            <div className="text-text-secondary">{sample.recipientAddress}</div>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">
              Owner & Dates
            </span>
            <div className="text-text-primary font-medium">{sample.ownerName || "Owner"}</div>
            <div className="text-text-muted tabular-nums">
              Req: {sample.requestedDispatchDate || "—"} | Sent: {sample.actualDispatchDate || "—"}
            </div>
          </div>
        </div>
      </Card>

      {feedbackBanner && (
        <Alert variant={feedbackBanner.type === "success" ? "success" : "danger"}>
          <p className="text-xs">{feedbackBanner.text}</p>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Sample Products & Per-Product Buyer Feedback */}
        <div className="lg:col-span-2 space-y-6">
          {/* Sample Items */}
          <Card className="p-5 border-border bg-surface space-y-3">
            <h2 className="text-sm font-bold text-text-primary">
              Sample SKUs Included ({sample.items.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b text-text-muted">
                  <tr>
                    <th className="py-2 pe-3">Product Name</th>
                    <th className="py-2 pe-3">SKU</th>
                    <th className="py-2 pe-3">Pack Size</th>
                    <th className="py-2 pe-3">Quantity</th>
                    <th className="py-2">Lot / Batch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sample.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 pe-3 font-semibold text-text-primary">{it.productName}</td>
                      <td className="py-2.5 pe-3 font-mono text-text-muted">{it.skuCode || "—"}</td>
                      <td className="py-2.5 pe-3 text-text-secondary">{it.packSize || "—"}</td>
                      <td className="py-2.5 pe-3 tabular-nums font-medium">
                        {it.quantity} {it.unit}
                      </td>
                      <td className="py-2.5 font-mono text-text-muted">{it.batchLotNumber || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Per-Product Buyer Feedback Ledger + Form */}
          <Card className="p-5 border-border bg-surface space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-bold text-text-primary">
                  Per-Product Buyer Feedback ({sample.feedback.length})
                </h2>
              </div>
            </div>

            {sample.feedback.length === 0 ? (
              <p className="text-xs text-text-muted italic">
                No buyer evaluation feedback recorded yet for these samples.
              </p>
            ) : (
              <div className="space-y-3">
                {sample.feedback.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-control border border-border bg-surface-subtle p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-text-primary">
                          {fb.itemName || "Overall Sample Dispatch"}
                        </span>
                        <Badge
                          variant={
                            fb.rating === "approved"
                              ? "success"
                              : fb.rating === "minor_changes"
                              ? "warning"
                              : fb.rating === "rejected"
                              ? "danger"
                              : "outline"
                          }
                          className="text-[10px] gap-1"
                        >
                          {fb.rating === "approved" ? (
                            <CheckCircle2 className="h-2.5 w-2.5" />
                          ) : fb.rating === "rejected" ? (
                            <AlertTriangle className="h-2.5 w-2.5" />
                          ) : null}
                          {fb.rating.replace(/_/g, " ")}
                        </Badge>
                        {fb.score !== null && (
                          <Badge variant="outline" className="text-[10px] tabular-nums">
                            {fb.score}/5
                          </Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-text-muted">
                        {new Date(fb.recordedAt).toLocaleString()} • {fb.recorderName || "Team"}
                      </span>
                    </div>
                    <p className="text-text-primary leading-relaxed">{fb.feedbackNotes}</p>
                    {fb.requestedChanges && (
                      <div className="text-[11px] text-warning font-medium">
                        Requested Adjustments: {fb.requestedChanges}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {canEdit && (
              <form onSubmit={handleSubmitFeedback} className="space-y-3 pt-4 border-t text-xs">
                <h3 className="font-bold text-text-primary">Record New Buyer Evaluation</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Sample Product Line">
                    <select
                      value={selectedItemId}
                      onChange={(e) => setSelectedItemId(e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                    >
                      <option value="">Overall Sample Feedback</option>
                      {sample.items.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.productName} {it.packSize ? `(${it.packSize})` : ""}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Evaluation Outcome">
                    <select
                      value={rating}
                      onChange={(e) => setRating(e.target.value as SampleFeedbackRating)}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                    >
                      {SAMPLE_FEEDBACK_RATINGS.map((r) => (
                        <option key={r} value={r}>
                          {r.replace(/_/g, " ").toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Score (1-5)">
                    <select
                      value={score}
                      onChange={(e) => setScore(e.target.value)}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                    >
                      <option value="5">5 — Excellent</option>
                      <option value="4">4 — Good</option>
                      <option value="3">3 — Acceptable / Changes</option>
                      <option value="2">2 — Needs Rework</option>
                      <option value="1">1 — Rejected</option>
                    </select>
                  </FormField>
                </div>

                <FormField label="Buyer Feedback Notes" required>
                  <Textarea
                    rows={3}
                    value={feedbackNotes}
                    onChange={(e) => setFeedbackNotes(e.target.value)}
                    placeholder="Record exact taste, packaging, quality, or lab test feedback from buyer..."
                    required
                  />
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Requested Adjustments (If Any)">
                    <Input
                      value={requestedChanges}
                      onChange={(e) => setRequestedChanges(e.target.value)}
                      placeholder="e.g. Adjust carton print or seal thickness"
                    />
                  </FormField>

                  <FormField label="Also Update Sample Status">
                    <select
                      value={advanceStatusOnFeedback}
                      onChange={(e) => setAdvanceStatusOnFeedback(e.target.value as SampleStatus | "")}
                      className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
                    >
                      <option value="">Keep Current Status ({sample.statusLabel})</option>
                      <option value="feedback_pending">Feedback Pending</option>
                      <option value="completed">Completed</option>
                    </select>
                  </FormField>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={isSavingFeedback}>
                    {isSavingFeedback ? "Recording..." : "Save Buyer Feedback"}
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </div>

        {/* Right Column: Courier & Status Control */}
        <Card className="p-5 border-border bg-surface h-fit space-y-4">
          <div className="flex items-center gap-2 border-b pb-3">
            <Truck className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold text-text-primary">Status & Courier Tracking</h2>
          </div>

          <form onSubmit={handleSaveLogistics} className="space-y-3 text-xs">
            <FormField label="Sample Workflow Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SampleStatus)}
                disabled={!canEdit}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
              >
                {SAMPLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {SAMPLE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Courier Provider">
              <select
                value={courierProvider}
                onChange={(e) => setCourierProvider(e.target.value as CourierProvider)}
                disabled={!canEdit}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
              >
                {COURIER_PROVIDERS.map((p) => (
                  <option key={p} value={p}>
                    {COURIER_PROVIDER_LABELS[p]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Courier Tracking # / AWB">
              <Input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                disabled={!canEdit}
                placeholder="Enter AWB number"
                className="font-mono"
              />
            </FormField>

            <div className="grid grid-cols-2 gap-2">
              <FormField label="Actual Dispatch">
                <Input
                  type="date"
                  value={actualDispatchDate}
                  onChange={(e) => setActualDispatchDate(e.target.value)}
                  disabled={!canEdit}
                  className="tabular-nums"
                />
              </FormField>
              <FormField label="Buyer Received">
                <Input
                  type="date"
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                  disabled={!canEdit}
                  className="tabular-nums"
                />
              </FormField>
            </div>

            <FormField label="Next Action">
              <Input
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                disabled={!canEdit}
                placeholder="e.g. Call buyer 48h after arrival"
              />
            </FormField>

            <FormField label="Next Action Deadline">
              <Input
                type="date"
                value={nextActionDueDate}
                onChange={(e) => setNextActionDueDate(e.target.value)}
                disabled={!canEdit}
                className="tabular-nums"
              />
            </FormField>

            <FormField label="Logistics Notes">
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={!canEdit}
              />
            </FormField>

            {canEdit && (
              <Button type="submit" disabled={isSaving} className="w-full gap-1.5">
                <Save className="h-3.5 w-3.5" />
                {isSaving ? "Saving..." : "Update Sample Tracking"}
              </Button>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
