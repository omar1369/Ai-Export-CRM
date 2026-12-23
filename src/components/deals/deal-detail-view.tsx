"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Building,
  User,
  Calendar,
  Clock,
  ArrowRight,
  Edit2,
  Trash2,
  History,
  CheckSquare,
  FileText,
  AlertCircle,
  Sparkles,
  XCircle,
  FileQuestion,
  Send,
  Scale,
  Users,
  CheckCircle2,
  Lock,
  Package,
  PackageCheck,
  ExternalLink,
  Layers,
  Ship,
} from "lucide-react";
import { Role } from "@/lib/auth/permissions";
import { DEAL_STAGES, DealStage, STAGE_LABELS } from "@/lib/validation/deal";
import { DealDetail } from "@/lib/services/deals";
import { BuyerBriefRecord } from "@/lib/services/buyer-briefs";
import { evaluateBuyerBriefStatus } from "@/lib/buyer-briefs/status";
import { SampleRequestSummary } from "@/lib/services/samples";
import { QuotationSummary } from "@/lib/services/quotations";
import { ArtworkRecord } from "@/lib/services/artworks";
import { OrderSummary } from "@/lib/services/orders";
import { BuyerPortalLinkRecord } from "@/lib/services/portal";
import { DealPortalPanel } from "@/components/deals/deal-portal-panel";
import { DealProgressStepper } from "@/components/deals/deal-progress-stepper";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  ApprovedProductChoice,
  BuyerBriefPanel,
} from "@/components/deals/buyer-brief-panel";
import { getTaskUrgency } from "@/lib/utils/timezone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface DealDetailViewProps {
  deal: DealDetail;
  initialBrief?: BuyerBriefRecord | null;
  initialSamples?: SampleRequestSummary[];
  initialQuotations?: QuotationSummary[];
  initialArtworks?: ArtworkRecord[];
  initialOrders?: OrderSummary[];
  initialPortalLinks?: BuyerPortalLinkRecord[];
  approvedProducts?: ApprovedProductChoice[];
  currentUserId: string;
  currentUserRole: Role;
}

const STAGE_CONFIG: Record<
  DealStage,
  {
    icon: React.ElementType;
    badgeVariant: "default" | "secondary" | "outline" | "danger";
    colorClass: string;
  }
> = {
  new_contact: { icon: Users, badgeVariant: "secondary", colorClass: "text-slate-600" },
  qualified: { icon: CheckCircle2, badgeVariant: "default", colorClass: "text-blue-600" },
  quotation_requested: { icon: FileQuestion, badgeVariant: "outline", colorClass: "text-amber-600" },
  quotation_sent: { icon: Send, badgeVariant: "outline", colorClass: "text-indigo-600" },
  negotiation: { icon: Scale, badgeVariant: "outline", colorClass: "text-orange-600" },
  won: { icon: Sparkles, badgeVariant: "default", colorClass: "text-emerald-600" },
  lost: { icon: XCircle, badgeVariant: "danger", colorClass: "text-rose-600" },
};

export function DealDetailView({
  deal: initialDeal,
  initialBrief = null,
  initialSamples = [],
  initialQuotations = [],
  initialArtworks = [],
  initialOrders = [],
  initialPortalLinks = [],
  approvedProducts = [],
  currentUserId,
  currentUserRole,
}: DealDetailViewProps) {
  const router = useRouter();
  const { dict } = useLocale();
  const [deal, setDeal] = React.useState<DealDetail>(initialDeal);
  const [brief, setBrief] = React.useState<BuyerBriefRecord | null>(initialBrief);

  // Permission calculation
  const isManagerOrAdmin = currentUserRole === "admin" || currentUserRole === "manager";
  const isOwner = deal.ownerUserId === currentUserId;
  const isCreator = deal.createdBy === currentUserId;
  const canEdit = isManagerOrAdmin || isOwner || isCreator;

  // Manual Stage Change Modal State
  const [isStageOpen, setIsStageOpen] = React.useState(false);
  const [targetStage, setTargetStage] = React.useState<DealStage>(deal.stage);
  const [stageReason, setStageReason] = React.useState("");
  const [lostReason, setLostReason] = React.useState("");
  const [stageError, setStageError] = React.useState<string | null>(null);
  const [isSubmittingStage, setIsSubmittingStage] = React.useState(false);

  // Edit Metadata Modal State
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [editName, setEditName] = React.useState(deal.name);
  const [editValue, setEditValue] = React.useState<string>(
    deal.expectedValue !== null ? String(deal.expectedValue) : ""
  );
  const [editCurrency, setEditCurrency] = React.useState(deal.currencyCode);
  const [editCloseDate, setEditCloseDate] = React.useState(deal.expectedCloseDate || "");
  const [editDescription, setEditDescription] = React.useState(deal.description || "");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = React.useState(false);

  // Delete Modal State
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  // Open Stage Modal
  const handleOpenStageModal = () => {
    const currentIndex = DEAL_STAGES.indexOf(deal.stage);
    const nextStage =
      currentIndex >= 0 && currentIndex < DEAL_STAGES.length - 1
        ? DEAL_STAGES[currentIndex + 1]
        : deal.stage;
    setTargetStage(nextStage);
    setStageReason("");
    setLostReason(deal.lostReason || "");
    setStageError(null);
    setIsStageOpen(true);
  };

  // Submit Manual Stage Change
  const handleConfirmStageChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (targetStage === deal.stage) {
      setIsStageOpen(false);
      return;
    }

    if (targetStage === "lost" && !lostReason.trim() && !stageReason.trim()) {
      setStageError("Please provide an explanatory reason why this deal is marked Lost.");
      return;
    }

    setIsSubmittingStage(true);
    setStageError(null);

    try {
      const res = await fetch(`/api/deals/${deal.id}/stage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_stage: targetStage,
          reason: stageReason.trim() || null,
          lost_reason: targetStage === "lost" ? lostReason.trim() || stageReason.trim() : null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to change stage");
      }

      const json = await res.json();
      if (json.data?.deal) {
        setDeal(json.data.deal);
      }
      setIsStageOpen(false);
      router.refresh();
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : "Error changing stage");
    } finally {
      setIsSubmittingStage(false);
    }
  };

  // Submit Edit Metadata
  const handleConfirmEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setEditError("Deal name is required.");
      return;
    }

    setIsSubmittingEdit(true);
    setEditError(null);

    try {
      const res = await fetch(`/api/deals/${deal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          expected_value: editValue ? parseFloat(editValue) : null,
          currency_code: editCurrency.trim().toUpperCase() || "USD",
          expected_close_date: editCloseDate || null,
          description: editDescription.trim() || null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update deal");
      }

      const json = await res.json();
      if (json.data?.deal) {
        setDeal(json.data.deal);
      }
      setIsEditOpen(false);
      router.refresh();
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "Error updating deal");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // Submit Delete Deal
  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/deals/${deal.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to delete deal");
      }

      router.push("/app/pipeline");
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Error deleting deal");
      setIsDeleting(false);
    }
  };

  // Format currency
  const formatCurrency = (amount: number | null, currency = "USD") => {
    if (amount === null || isNaN(amount)) return null;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const currentCfg = STAGE_CONFIG[deal.stage];
  const CurrentIcon = currentCfg.icon;

  // Control Strip derived values
  const nextPendingTask = deal.tasks.find((t) => t.status !== "completed" && t.status !== "cancelled");
  const controlNextAction =
    brief?.nextAction || nextPendingTask?.title || "Complete Buyer Brief & define next step";
  const controlDeadlineIso = brief?.nextActionDueAt || nextPendingTask?.dueAt || null;
  const controlUrgency = controlDeadlineIso ? getTaskUrgency(controlDeadlineIso, "UTC") : "no_due_date";
  const latestUpdateIso =
    [deal.updatedAt, brief?.updatedAt, deal.stageHistory[0]?.createdAt]
      .filter((x): x is string => Boolean(x))
      .sort()
      .reverse()[0] || deal.updatedAt;

  const briefStatus = evaluateBuyerBriefStatus(
    brief ? { itemCount: brief.items.length, missingInfo: brief.missingInfo } : null
  );

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          href="/app/pipeline"
          className="inline-flex items-center gap-1 hover:text-foreground transition-colors font-medium"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Pipeline
        </Link>
        <span>/</span>
        <span className="text-foreground truncate max-w-xs">{deal.name}</span>
      </div>

      {/* Sticky Top Opportunity Control Strip */}
      <Card className="sticky top-16 z-20 px-4 py-3 border-primary/25 bg-surface/95 backdrop-blur shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs items-center">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">Owner</span>
            <span className="font-semibold text-text-primary truncate block">
              {deal.ownerName || "Unassigned"}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">Current Stage</span>
            <Badge variant={currentCfg.badgeVariant} className="text-[10px] mt-0.5">
              {deal.stageLabel}
            </Badge>
          </div>
          <div className="col-span-2 md:col-span-1">
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">Next Action</span>
            <span className="font-medium text-text-primary truncate block" title={controlNextAction}>
              {controlNextAction}
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">Deadline</span>
            {controlDeadlineIso ? (
              <span
                className={`font-semibold tabular-nums ${
                  controlUrgency === "overdue"
                    ? "text-danger"
                    : controlUrgency === "due_today"
                    ? "text-warning"
                    : "text-text-primary"
                }`}
              >
                {new Date(controlDeadlineIso).toLocaleDateString()}
              </span>
            ) : (
              <span className="text-text-muted italic">Unscheduled</span>
            )}
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">
              Brief Status
            </span>
            <Badge
              variant={
                briefStatus.isComplete
                  ? "success"
                  : briefStatus.status === "missing"
                  ? "danger"
                  : "warning"
              }
              className="text-[10px] mt-0.5 tabular-nums"
              title={briefStatus.missingInfo.join(" · ") || undefined}
            >
              {briefStatus.label}
            </Badge>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-text-muted block">Latest Update</span>
            <span className="text-text-secondary tabular-nums">
              {new Date(latestUpdateIso).toLocaleDateString()}
            </span>
          </div>
        </div>
      </Card>

      {/* Deal Progress Stepper (Brief → Sample → Quote → Order → Shipped → Paid) */}
      <DealProgressStepper
        hasBrief={Boolean(brief)}
        briefComplete={briefStatus.isComplete}
        hasSample={initialSamples.length > 0}
        hasQuote={initialQuotations.length > 0}
        hasApprovedQuote={initialQuotations.some((q) =>
          ["approved", "sent", "accepted"].includes(q.status)
        )}
        hasOrder={initialOrders.length > 0}
        isShipped={initialOrders.some(
          (o) =>
            o.shipmentSummaryStatus === "partially_shipped" ||
            o.shipmentSummaryStatus === "fully_shipped"
        )}
        isPaid={initialOrders.some((o) => o.paymentSummaryStatus === "paid")}
      />

      {/* Main Deal Header Card */}
      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">{deal.name}</h1>
              <Badge variant={currentCfg.badgeVariant} className="text-xs px-2.5 py-0.5 gap-1.5">
                <CurrentIcon className="h-3.5 w-3.5" />
                <span>{deal.stageLabel}</span>
              </Badge>
            </div>

            {/* Key Metadata Row */}
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              {deal.companyName && (
                <div className="flex items-center gap-1">
                  <Building className="h-3.5 w-3.5" />
                  {deal.externalCompanyId ? (
                    <Link
                      href={`/app/companies/${deal.externalCompanyId}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {deal.companyName}
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">{deal.companyName}</span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1">
                <User className="h-3.5 w-3.5" />
                <span>Owner: </span>
                <span className="font-medium text-foreground">{deal.ownerName || "Unassigned"}</span>
              </div>

              {deal.expectedCloseDate && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Target Close: </span>
                  <span className="font-medium text-foreground">{deal.expectedCloseDate}</span>
                </div>
              )}

              <div className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                <span>Created: </span>
                <span className="font-medium text-foreground">
                  {new Date(deal.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <>
                <Button onClick={handleOpenStageModal} className="gap-2">
                  <ArrowRight className="h-4 w-4" />
                  Change Stage
                </Button>
                <Button variant="outline" onClick={() => setIsEditOpen(true)} className="gap-1.5">
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setIsDeleteOpen(true)}
                  className="gap-1.5 text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-md">
                <Lock className="h-3.5 w-3.5" />
                <span>Read-only (assigned to {deal.ownerName || "another member"})</span>
              </div>
            )}
          </div>
        </div>

        {/* Commercial Highlights Bar */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 border-t pt-4">
          <div className="rounded-md bg-muted/40 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {deal.latestQuoteTotal !== null && deal.latestQuoteTotal !== undefined
                ? `Latest Quote (${deal.latestQuoteNumber || "Active"})`
                : "Expected Deal Value"}
            </div>
            <div className="mt-1 text-lg font-bold text-foreground">
              {deal.latestQuoteTotal !== null && deal.latestQuoteTotal !== undefined ? (
                formatCurrency(deal.latestQuoteTotal, deal.latestQuoteCurrency || deal.currencyCode)
              ) : deal.expectedValue !== null ? (
                formatCurrency(deal.expectedValue, deal.currencyCode)
              ) : (
                <span className="text-sm font-normal text-muted-foreground">Unspecified</span>
              )}
            </div>
            {deal.latestQuoteTotal !== null &&
              deal.latestQuoteTotal !== undefined &&
              deal.expectedValue !== null && (
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Est. deal value: {formatCurrency(deal.expectedValue, deal.currencyCode)}
                </div>
              )}
          </div>

          <div className="rounded-md bg-muted/40 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Associated Contacts
            </div>
            <div className="mt-1 text-lg font-bold text-foreground">
              {deal.contacts.length} {deal.contacts.length === 1 ? "Contact" : "Contacts"}
            </div>
          </div>

          <div className="rounded-md bg-muted/40 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Deal Outcome Status
            </div>
            <div className="mt-1 text-sm font-medium text-foreground">
              {deal.closedAt ? (
                deal.stage === "won" ? (
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    Won on {new Date(deal.closedAt).toLocaleDateString()}
                  </span>
                ) : (
                  <span className="text-rose-700 dark:text-rose-400 font-semibold">
                    Lost on {new Date(deal.closedAt).toLocaleDateString()}
                  </span>
                )
              ) : (
                <span className="text-primary font-semibold">{dict.dealTabs.activeInFunnel}</span>
              )}
            </div>
          </div>
        </div>

        {/* Lost Reason Banner if Deal is Lost */}
        {deal.stage === "lost" && deal.lostReason && (
          <div className="mt-4 rounded-md border border-rose-300 bg-rose-50/70 p-3.5 dark:border-rose-900 dark:bg-rose-950/30">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-600 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                  Recorded Reason for Loss
                </h4>
                <p className="mt-1 text-sm text-rose-950 dark:text-rose-200">{deal.lostReason}</p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Main Tabbed Details */}
      <Tabs defaultValue="brief" className="space-y-4">
        <TabsList className="flex flex-wrap w-full max-w-3xl h-auto gap-1">
          <TabsTrigger value="brief" className="gap-1.5">
            <Package className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.brief} ({brief?.items.length || 0})</span>
          </TabsTrigger>
          <TabsTrigger value="samples" className="gap-1.5">
            <PackageCheck className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.samples} ({initialSamples.length})</span>
          </TabsTrigger>
          <TabsTrigger value="quotations" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.quotations} ({initialQuotations.length})</span>
          </TabsTrigger>
          <TabsTrigger value="artworks" className="gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.artworks} ({initialArtworks.length})</span>
          </TabsTrigger>
          <TabsTrigger value="orders" className="gap-1.5">
            <Ship className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.orders} ({initialOrders.length})</span>
          </TabsTrigger>
          <TabsTrigger value="portal" className="gap-1.5">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.portal} ({initialPortalLinks.length})</span>
          </TabsTrigger>
          <TabsTrigger value="overview">{dict.dealTabs.overview}</TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <History className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.history} ({deal.stageHistory.length})</span>
          </TabsTrigger>
          <TabsTrigger value="tasks" className="gap-1.5">
            <CheckSquare className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.tasks} ({deal.tasks.length})</span>
          </TabsTrigger>
          <TabsTrigger value="requirements" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            <span>{dict.dealTabs.requirements} ({deal.buyerRequirements.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 0: MULTI-LINE BUYER BRIEF */}
        <TabsContent value="brief" className="space-y-6">
          <BuyerBriefPanel
            dealId={deal.id}
            initialBrief={brief}
            defaultCurrency={deal.currencyCode}
            canEdit={canEdit}
            approvedProducts={approvedProducts}
            onBriefSaved={(saved) => setBrief(saved)}
          />
        </TabsContent>

        {/* TAB 1B: LINKED SAMPLES */}
        <TabsContent value="samples" className="space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  Linked Sample Dispatches &amp; Feedback
                </h3>
                <p className="text-xs text-muted-foreground">
                  Track product samples sent for this opportunity, courier references, and buyer evaluations.
                </p>
              </div>
              <Link href="/app/samples">
                <Button size="sm" variant="outline" className="text-xs gap-1.5">
                  <PackageCheck className="h-3.5 w-3.5" />
                  Manage Samples Queue
                </Button>
              </Link>
            </div>

            {initialSamples.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No sample requests logged for this opportunity yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {initialSamples.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border p-3.5"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/app/samples/${s.id}`}
                          className="font-mono font-bold text-primary hover:underline"
                        >
                          {s.referenceCode}
                        </Link>
                        <Badge variant="outline" className="text-[10px]">
                          {s.statusLabel}
                        </Badge>
                        <span className="text-muted-foreground tabular-nums">
                          {s.itemCount} {s.itemCount === 1 ? "SKU" : "SKUs"}
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        To: <span className="text-foreground font-medium">{s.recipientName}</span>
                        {s.trackingNumber ? ` • ${s.courierProvider.toUpperCase()}: ${s.trackingNumber}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {s.trackingUrl && (
                        <a
                          href={s.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          Track
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <Link href={`/app/samples/${s.id}`}>
                        <Button size="sm" variant="outline" className="text-xs">
                          Open Sample
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 1C: LINKED QUOTATIONS */}
        <TabsContent value="quotations" className="space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  Structured Export Quotations
                </h3>
                <p className="text-xs text-muted-foreground">
                  Versioned multi-option offers, commercial trade terms, PDFs, and approval state for this opportunity.
                </p>
              </div>
              <Link href="/app/quotations">
                <Button size="sm" variant="outline" className="text-xs gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  Quotations Workspace
                </Button>
              </Link>
            </div>

            {initialQuotations.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No quotations created for this opportunity yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {initialQuotations.map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border p-3.5"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/app/quotations/${q.id}`}
                          className="font-mono font-bold text-primary hover:underline"
                        >
                          {q.quoteNumber}
                        </Link>
                        <Badge variant="outline" className="text-[10px]">
                          v{q.currentVersion}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {q.statusLabel}
                        </Badge>
                      </div>
                      <div className="text-muted-foreground">
                        {q.currencyCode} · {q.incoterm}
                        {q.namedPlace ? ` (${q.namedPlace})` : ""}
                        {q.validityDate ? ` • Valid until ${q.validityDate}` : ""}
                      </div>
                    </div>

                    <Link href={`/app/quotations/${q.id}`}>
                      <Button size="sm" variant="outline" className="text-xs">
                        Open Builder
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 1D: LINKED PACKAGING ARTWORKS */}
        <TabsContent value="artworks" className="space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  Packaging Artwork Approvals
                </h3>
                <p className="text-xs text-muted-foreground">
                  Version-locked print proofs, Manager/Admin sign-offs, and confirmed production &amp; dispatch schedules.
                </p>
              </div>
              <Link href="/app/artworks">
                <Button size="sm" variant="outline" className="text-xs gap-1.5">
                  <Layers className="h-3.5 w-3.5" />
                  Open Artwork Vault
                </Button>
              </Link>
            </div>

            {initialArtworks.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No packaging artworks linked to this opportunity yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {initialArtworks.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border p-3.5"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {a.productName}
                        </span>
                        {a.skuCode && (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            [{a.skuCode}]
                          </span>
                        )}
                        <Badge variant="outline" className="text-[10px]">
                          v{a.currentVersion}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {a.statusLabel}
                        </Badge>
                      </div>
                      <div className="text-muted-foreground">
                        {a.packagingFormat || "Packaging spec TBD"}
                        {a.confirmedProductionDate
                          ? ` • Prod: ${a.confirmedProductionDate}`
                          : ""}
                        {a.confirmedDispatchDate
                          ? ` • Dispatch: ${a.confirmedDispatchDate}`
                          : ""}
                      </div>
                    </div>

                    <Link href="/app/artworks">
                      <Button size="sm" variant="outline" className="text-xs">
                        Manage in Vault
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 1E: LINKED ORDERS & SHIPMENTS */}
        <TabsContent value="orders" className="space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  Export Orders &amp; Partial Shipments
                </h3>
                <p className="text-xs text-muted-foreground">
                  Track confirmed orders converted from approved quotes, partial shipment splits, and milestone delivery status.
                </p>
              </div>
              <Link href="/app/orders">
                <Button size="sm" variant="outline" className="text-xs gap-1.5">
                  <Ship className="h-3.5 w-3.5" />
                  Orders Workspace
                </Button>
              </Link>
            </div>

            {initialOrders.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No export orders created for this opportunity yet. Convert an approved quotation to start order fulfillment.
              </div>
            ) : (
              <div className="space-y-2.5">
                {initialOrders.map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border p-3.5"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/app/orders/${o.id}`}
                          className="font-mono font-bold text-primary hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                        <Badge variant="outline" className="text-[10px]">
                          {o.orderStatusLabel}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          Shipment: {o.shipmentSummaryLabel}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          Payment: {o.paymentSummaryStatus}
                        </Badge>
                      </div>
                      <div className="text-muted-foreground tabular-nums">
                        {o.currencyCode} {o.totalAmount.toLocaleString()} · {o.incoterm}
                        {o.customerPoRef ? ` • PO: ${o.customerPoRef}` : ""}
                      </div>
                    </div>

                    <Link href={`/app/orders/${o.id}`}>
                      <Button size="sm" variant="outline" className="text-xs">
                        Open Order &amp; Shipments
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 1F: BUYER PORTAL LINKS */}
        <TabsContent value="portal" className="space-y-4">
          <DealPortalPanel
            dealId={deal.id}
            initialLinks={initialPortalLinks}
            canManage={canEdit}
          />
        </TabsContent>

        {/* TAB 1: OVERVIEW */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Commercial Context & Description */}
            <Card className="p-5 space-y-3">
              <h3 className="font-semibold text-foreground text-sm uppercase tracking-wide">
                Commercial Description & Scope
              </h3>
              {deal.description ? (
                <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">
                  {deal.description}
                </p>
              ) : (
                <div className="text-sm text-muted-foreground italic">
                  No commercial description added yet.
                </div>
              )}
            </Card>

            {/* Associated Contacts List */}
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground text-sm uppercase tracking-wide">
                  Associated Contacts
                </h3>
                <Badge variant="outline">{deal.contacts.length}</Badge>
              </div>

              {deal.contacts.length === 0 ? (
                <div className="text-sm text-muted-foreground italic">
                  No contacts currently linked to this deal.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {deal.contacts.map((c) => (
                    <div
                      key={c.contactId}
                      className="flex items-center justify-between rounded-md border p-3 hover:bg-muted/40 transition-colors"
                    >
                      <div className="space-y-0.5">
                        <Link
                          href={`/app/contacts/${c.contactId}`}
                          className="font-medium text-sm text-foreground hover:text-primary transition-colors"
                        >
                          {c.fullName}
                        </Link>
                        {c.jobTitle && (
                          <div className="text-xs text-muted-foreground">{c.jobTitle}</div>
                        )}
                        <div className="flex items-center gap-3 text-xs text-muted-foreground pt-0.5">
                          {c.email && <span>{c.email}</span>}
                          {c.phone && <span>{c.phone}</span>}
                        </div>
                      </div>
                      <Badge variant="secondary" className="capitalize text-[10px]">
                        {c.relationshipLabel.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: STAGE HISTORY (APPEND-ONLY AUDIT LOG) */}
        <TabsContent value="history">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">Sequential Stage Audit History</h3>
                <p className="text-xs text-muted-foreground">
                  Strict append-only record of every stage transition, actor, and rationale.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded">
                <Lock className="h-3 w-3" />
                <span>AI Modification Disabled</span>
              </div>
            </div>

            {deal.stageHistory.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                No stage history recorded yet.
              </div>
            ) : (
              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {deal.stageHistory.map((h, idx) => (
                  <div key={h.id} className="relative flex items-start gap-4">
                    {/* Timeline Node */}
                    <div
                      className={`absolute -left-6 top-1 h-3 w-3 rounded-full border-2 border-background ${
                        idx === 0 ? "bg-primary" : "bg-muted-foreground"
                      }`}
                    />

                    <div className="flex-1 rounded-md border bg-card p-3.5 shadow-sm space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {h.previousStageLabel ? (
                            <>
                              <Badge variant="outline" className="text-xs">
                                {h.previousStageLabel}
                              </Badge>
                              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                            </>
                          ) : null}
                          <Badge variant="default" className="text-xs">
                            {h.newStageLabel}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(h.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <User className="h-3 w-3" />
                        <span>Changed by: </span>
                        <span className="font-medium text-foreground">{h.changerName || "Team Member"}</span>
                      </div>

                      {h.reason && (
                        <div className="mt-2 rounded bg-muted/50 p-2 text-xs text-foreground/90 italic">
                          &ldquo;{h.reason}&rdquo;
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 3: TASKS */}
        <TabsContent value="tasks">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">Linked Deal Tasks</h3>
                <p className="text-xs text-muted-foreground">Action items and deadlines related to this deal.</p>
              </div>
              <Link href={`/app/tasks?dealId=${deal.id}`}>
                <Button size="sm" variant="outline" className="text-xs">
                  View in Tasks
                </Button>
              </Link>
            </div>

            {deal.tasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No tasks currently linked to this deal.
              </div>
            ) : (
              <div className="space-y-2">
                {deal.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between rounded-md border p-3 hover:bg-muted/40 transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium text-sm text-foreground">{task.title}</div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>Assigned to: {task.assigneeName || "Unassigned"}</span>
                        {task.dueAt && <span>Due: {new Date(task.dueAt).toLocaleDateString()}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {task.priority}
                      </Badge>
                      <Badge
                        variant={task.status === "completed" ? "default" : "secondary"}
                        className="capitalize text-[10px]"
                      >
                        {task.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* TAB 4: BUYER REQUIREMENTS */}
        <TabsContent value="requirements">
          <Card className="p-5 space-y-4">
            <div className="border-b pb-3">
              <h3 className="text-base font-semibold text-foreground">Export Specifications & Commercial Requirements</h3>
              <p className="text-xs text-muted-foreground">
                Captured buyer requirements linked to this deal&apos;s associated contacts.
              </p>
            </div>

            {deal.buyerRequirements.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No buyer requirements captured for the contacts linked to this deal.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {deal.buyerRequirements.map((req) => (
                  <div key={req.id} className="rounded-md border bg-card p-4 space-y-2 shadow-sm">
                    <div className="font-semibold text-sm text-foreground">{req.productName}</div>
                    {req.specifications && (
                      <div className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Specifications: </span>
                        {req.specifications}
                      </div>
                    )}
                    {(req.quantityValue !== null || req.targetPriceValue !== null) && (
                      <div className="flex items-center gap-4 text-xs pt-1 border-t">
                        {req.quantityValue !== null && (
                          <div>
                            <span className="text-muted-foreground">Quantity: </span>
                            <span className="font-semibold text-foreground">
                              {req.quantityValue} {req.quantityUnit || ""}
                            </span>
                          </div>
                        )}
                        {req.targetPriceValue !== null && (
                          <div>
                            <span className="text-muted-foreground">Target Price: </span>
                            <span className="font-semibold text-foreground">
                              {req.targetPriceValue} {req.targetPriceCurrency || "USD"}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {req.commercialRequest && (
                      <div className="text-xs text-foreground/80 italic pt-1">
                        &ldquo;{req.commercialRequest}&rdquo;
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* MODAL: MANUAL MOVE STAGE */}
      <Dialog open={isStageOpen} onOpenChange={setIsStageOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleConfirmStageChange}>
            <DialogHeader>
              <DialogTitle>Move Deal Stage</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-3">
              {stageError && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{stageError}</div>
              )}

              <div className="rounded-md border bg-muted/40 p-3 text-sm">
                <div className="font-semibold text-foreground">{deal.name}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Current:</span>
                  <Badge variant="outline">{deal.stageLabel}</Badge>
                </div>
              </div>

              <FormField label="Destination Stage" required>
                <select
                  value={targetStage}
                  onChange={(e) => setTargetStage(e.target.value as DealStage)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {DEAL_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_LABELS[s]} {s === deal.stage ? "(Current)" : ""}
                    </option>
                  ))}
                </select>
              </FormField>

              {targetStage === "lost" ? (
                <FormField label="Reason for Lost Deal" required>
                  <textarea
                    value={lostReason}
                    onChange={(e) => setLostReason(e.target.value)}
                    placeholder="e.g. Price gap too wide, payment terms rejected, buyer postponed project..."
                    className="w-full rounded-md border border-input bg-background p-2.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    rows={3}
                    required
                  />
                </FormField>
              ) : (
                <FormField label="Stage Transition Note / Reason (Optional)">
                  <textarea
                    value={stageReason}
                    onChange={(e) => setStageReason(e.target.value)}
                    placeholder="e.g. Formal quotation submitted to buyer by email..."
                    className="w-full rounded-md border border-input bg-background p-2.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    rows={2}
                  />
                </FormField>
              )}

              <div className="rounded-md bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-medium">Audit Compliance Guarantee:</p>
                <p className="mt-0.5">
                  This transition will be recorded in the append-only stage audit history with your user ID and timestamp.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsStageOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingStage || targetStage === deal.stage}
                variant={targetStage === "lost" ? "danger" : "default"}
              >
                {isSubmittingStage ? "Updating..." : `Move to ${STAGE_LABELS[targetStage]}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: EDIT DEAL METADATA */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleConfirmEdit}>
            <DialogHeader>
              <DialogTitle>Edit Deal Details</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {editError && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{editError}</div>
              )}

              <FormField label="Deal Name" required>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Deal name..."
                  required
                />
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Expected Value">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    placeholder="e.g. 50000"
                  />
                </FormField>

                <FormField label="Currency">
                  <select
                    value={editCurrency}
                    onChange={(e) => setEditCurrency(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AED">AED (د.إ)</option>
                    <option value="SAR">SAR (﷼)</option>
                  </select>
                </FormField>
              </div>

              <FormField label="Target Close Date">
                <Input
                  type="date"
                  value={editCloseDate}
                  onChange={(e) => setEditCloseDate(e.target.value)}
                />
              </FormField>

              <FormField label="Description">
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Commercial specifics, contract details..."
                  className="w-full rounded-md border border-input bg-background p-2.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  rows={3}
                />
              </FormField>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingEdit}>
                {isSubmittingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: DELETE DEAL */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Deal</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-3">
            {deleteError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{deleteError}</div>
            )}
            <p className="text-sm text-foreground">
              Are you sure you want to delete <span className="font-semibold">{deal.name}</span>?
            </p>
            <p className="text-xs text-muted-foreground">
              This action cannot be undone. All stage history records for this deal will be deleted.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
