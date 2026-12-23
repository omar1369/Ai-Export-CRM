"use client";

import * as React from "react";
import Link from "next/link";
import {
  Kanban,
  Plus,
  Search,
  Building,
  User,
  Calendar,
  ArrowRight,
  CheckCircle2,
  XCircle,
  FileQuestion,
  Send,
  Scale,
  Sparkles,
  Users,
} from "lucide-react";
import { DEAL_STAGES, DealStage, STAGE_LABELS } from "@/lib/validation/deal";
import { DealItem, PipelineBoardData } from "@/lib/services/deals";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface CompanyOption {
  id: string;
  name: string;
}

interface ContactOption {
  id: string;
  fullName: string;
  companyId: string | null;
  companyName: string | null;
}

interface PipelineBoardViewProps {
  initialBoard: PipelineBoardData;
  currentUserId: string;
  isManagerOrAdmin?: boolean;
  companyOptions?: CompanyOption[];
  contactOptions?: ContactOption[];
}

const STAGE_CONFIG: Record<
  DealStage,
  {
    icon: React.ElementType;
    badgeVariant: "default" | "secondary" | "outline" | "danger";
    colorClass: string;
    borderClass: string;
    bgClass: string;
  }
> = {
  new_contact: {
    icon: Users,
    badgeVariant: "secondary",
    colorClass: "text-slate-700 dark:text-slate-300",
    borderClass: "border-slate-300 dark:border-slate-700",
    bgClass: "bg-slate-50 dark:bg-slate-900/40",
  },
  qualified: {
    icon: CheckCircle2,
    badgeVariant: "default",
    colorClass: "text-blue-700 dark:text-blue-400",
    borderClass: "border-blue-300 dark:border-blue-800",
    bgClass: "bg-blue-50/50 dark:bg-blue-950/20",
  },
  quotation_requested: {
    icon: FileQuestion,
    badgeVariant: "outline",
    colorClass: "text-amber-700 dark:text-amber-400",
    borderClass: "border-amber-300 dark:border-amber-800",
    bgClass: "bg-amber-50/50 dark:bg-amber-950/20",
  },
  quotation_sent: {
    icon: Send,
    badgeVariant: "outline",
    colorClass: "text-indigo-700 dark:text-indigo-400",
    borderClass: "border-indigo-300 dark:border-indigo-800",
    bgClass: "bg-indigo-50/50 dark:bg-indigo-950/20",
  },
  negotiation: {
    icon: Scale,
    badgeVariant: "outline",
    colorClass: "text-orange-700 dark:text-orange-400",
    borderClass: "border-orange-300 dark:border-orange-800",
    bgClass: "bg-orange-50/50 dark:bg-orange-950/20",
  },
  won: {
    icon: Sparkles,
    badgeVariant: "default",
    colorClass: "text-emerald-700 dark:text-emerald-400",
    borderClass: "border-emerald-300 dark:border-emerald-800",
    bgClass: "bg-emerald-50/50 dark:bg-emerald-950/20",
  },
  lost: {
    icon: XCircle,
    badgeVariant: "danger",
    colorClass: "text-rose-700 dark:text-rose-400",
    borderClass: "border-rose-300 dark:border-rose-800",
    bgClass: "bg-rose-50/50 dark:bg-rose-950/20",
  },
};

export function PipelineBoardView({
  initialBoard,
  currentUserId,
  companyOptions = [],
  contactOptions = [],
}: PipelineBoardViewProps) {
  const [board, setBoard] = React.useState<PipelineBoardData>(initialBoard);
  const [search, setSearch] = React.useState("");
  const [filterOwner, setFilterOwner] = React.useState<"all" | "mine">("all");
  const [viewMode, setViewMode] = React.useState<"board" | "list">("board");
  const [mobileActiveStage, setMobileActiveStage] = React.useState<DealStage>("new_contact");
  const [, setIsLoading] = React.useState(false);

  // New Deal Modal State
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [createName, setCreateName] = React.useState("");
  const [createStage, setCreateStage] = React.useState<DealStage>("new_contact");
  const [createValue, setCreateValue] = React.useState<string>("");
  const [createCurrency, setCreateCurrency] = React.useState("USD");
  const [createCloseDate, setCreateCloseDate] = React.useState("");
  const [createDescription, setCreateDescription] = React.useState("");
  const [createCompanyId, setCreateCompanyId] = React.useState("");
  const [createContactId, setCreateContactId] = React.useState("");
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [isSubmittingCreate, setIsSubmittingCreate] = React.useState(false);

  // Move Stage Modal State (Strict Manual Transition with Audit Trail)
  const [stageModalDeal, setStageModalDeal] = React.useState<DealItem | null>(null);
  const [targetStage, setTargetStage] = React.useState<DealStage>("qualified");
  const [stageReason, setStageReason] = React.useState("");
  const [lostReason, setLostReason] = React.useState("");
  const [stageError, setStageError] = React.useState<string | null>(null);
  const [isSubmittingStage, setIsSubmittingStage] = React.useState(false);

  // Reload Board from API
  const refreshBoard = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (filterOwner === "mine") params.set("ownerUserId", currentUserId);

      const res = await fetch(`/api/pipeline?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data) setBoard(json.data);
      }
    } catch (err) {
      console.error("Failed to refresh pipeline:", err);
    } finally {
      setIsLoading(false);
    }
  }, [search, filterOwner, currentUserId]);

  // Debounced search trigger
  React.useEffect(() => {
    const timer = setTimeout(() => {
      refreshBoard();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, filterOwner, refreshBoard]);

  // Handle Create Deal
  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim()) {
      setCreateError("Deal name is required.");
      return;
    }
    if (!createCompanyId) {
      setCreateError("Please select a buyer company before saving the deal.");
      return;
    }
    if (!createContactId) {
      setCreateError("Please link a buyer contact before saving the deal.");
      return;
    }

    setIsSubmittingCreate(true);
    setCreateError(null);

    try {
      const payload = {
        name: createName.trim(),
        stage: createStage,
        expected_value: createValue ? parseFloat(createValue) : null,
        currency_code: createCurrency.trim().toUpperCase() || "USD",
        expected_close_date: createCloseDate || null,
        description: createDescription.trim() || null,
        external_company_id: createCompanyId,
        contact_ids: [createContactId],
      };

      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to create deal");
      }

      // Reset and close
      setCreateName("");
      setCreateStage("new_contact");
      setCreateValue("");
      setCreateCloseDate("");
      setCreateDescription("");
      setCreateCompanyId("");
      setCreateContactId("");
      setIsCreateOpen(false);
      await refreshBoard();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Error creating deal");
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  // Open Stage Modal
  const openMoveStage = (deal: DealItem) => {
    setStageModalDeal(deal);
    // Default target stage to next stage in line if available
    const currentIndex = DEAL_STAGES.indexOf(deal.stage);
    const nextStage =
      currentIndex >= 0 && currentIndex < DEAL_STAGES.length - 1
        ? DEAL_STAGES[currentIndex + 1]
        : deal.stage;
    setTargetStage(nextStage);
    setStageReason("");
    setLostReason("");
    setStageError(null);
  };

  // Handle Manual Stage Change
  const handleConfirmStageChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageModalDeal) return;

    if (targetStage === stageModalDeal.stage) {
      setStageModalDeal(null);
      return;
    }

    if (targetStage === "lost" && !lostReason.trim() && !stageReason.trim()) {
      setStageError("Please provide a reason why this deal was marked Lost.");
      return;
    }

    setIsSubmittingStage(true);
    setStageError(null);

    try {
      const res = await fetch(`/api/deals/${stageModalDeal.id}/stage`, {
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

      setStageModalDeal(null);
      await refreshBoard();
    } catch (err: unknown) {
      setStageError(err instanceof Error ? err.message : "Error changing stage");
    } finally {
      setIsSubmittingStage(false);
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

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Kanban className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Sales Pipeline</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Strict 7-stage export sales pipeline. Manual stage audit log enforced — AI never alters stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            New Deal
          </Button>
        </div>
      </div>

      {/* KPI Stats & Control Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4 border-l-4 border-l-primary">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Active Deals</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-foreground">{board.totalDeals}</span>
            <span className="text-xs text-muted-foreground">Across all stages</span>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-600">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pipeline Stated Value</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-foreground">
              {board.totalValue > 0 ? formatCurrency(board.totalValue) : "$0"}
            </span>
            <span className="text-xs text-muted-foreground">Excludes unset amounts</span>
          </div>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Approved Stages</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-foreground">7 Stages</span>
            <span className="text-xs text-muted-foreground">Sequential funnel</span>
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border bg-card p-3 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deals by name..."
            className="ps-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border bg-muted p-1 text-xs">
            <button
              type="button"
              onClick={() => setFilterOwner("all")}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                filterOwner === "all"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Deals
            </button>
            <button
              type="button"
              onClick={() => setFilterOwner("mine")}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                filterOwner === "mine"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              My Deals
            </button>
          </div>

          <div className="hidden lg:flex items-center rounded-md border bg-muted p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                viewMode === "board"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              List
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE STAGE SELECTOR (Visible on screens < lg) */}
      <div className="lg:hidden">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Select Stage</div>
        <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          {DEAL_STAGES.map((stg) => {
            const col = board.stages[stg];
            const isActive = mobileActiveStage === stg;
            return (
              <button
                key={stg}
                type="button"
                onClick={() => setMobileActiveStage(stg)}
                className={`flex-shrink-0 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors border ${
                  isActive
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                <span>{STAGE_LABELS[stg]}</span>
                <span
                  className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.2 text-[10px] ${
                    isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-foreground"
                  }`}
                >
                  {col?.count || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile Stage Cards List */}
        <div className="mt-4 space-y-3">
          {(() => {
            const activeCol = board.stages[mobileActiveStage];
            const cfg = STAGE_CONFIG[mobileActiveStage];
            const Icon = cfg.icon;

            return (
              <div className="rounded-lg border bg-card p-4">
                <div className="flex items-center justify-between border-b pb-3 mb-3">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${cfg.colorClass}`} />
                    <h2 className="text-base font-semibold">{STAGE_LABELS[mobileActiveStage]}</h2>
                    <Badge variant={cfg.badgeVariant}>{activeCol?.count || 0}</Badge>
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">
                    {activeCol?.totalValue && activeCol.totalValue > 0
                      ? formatCurrency(activeCol.totalValue)
                      : "No value set"}
                  </div>
                </div>

                {activeCol?.deals.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    No deals in {STAGE_LABELS[mobileActiveStage]}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeCol?.deals.map((deal) => (
                      <DealCard
                        key={deal.id}
                        deal={deal}
                        onMoveStage={() => openMoveStage(deal)}
                        formatCurrency={formatCurrency}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* DESKTOP LIST VIEW */}
      {viewMode === "list" && (
        <div className="hidden lg:block">
          <Card className="overflow-hidden border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-muted/50 text-text-muted uppercase text-[10px] border-b border-border">
                  <tr>
                    <th className="py-3 px-4 text-start">Deal</th>
                    <th className="py-3 px-4 text-start">Buyer</th>
                    <th className="py-3 px-4 text-start">Stage</th>
                    <th className="py-3 px-4 text-end">Value</th>
                    <th className="py-3 px-4 text-start">Owner</th>
                    <th className="py-3 px-4 text-end">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {DEAL_STAGES.flatMap((stg) => board.stages[stg].deals).map((deal) => {
                    const hasQuote =
                      deal.latestQuoteTotal !== null && deal.latestQuoteTotal !== undefined;
                    const primaryVal = hasQuote
                      ? formatCurrency(
                          deal.latestQuoteTotal ?? null,
                          deal.latestQuoteCurrency || deal.currencyCode
                        )
                      : formatCurrency(deal.expectedValue, deal.currencyCode);
                    return (
                      <tr key={deal.id} className="hover:bg-surface-subtle/60">
                        <td className="py-3 px-4 font-semibold text-foreground">
                          <Link href={`/app/deals/${deal.id}`} className="hover:text-primary hover:underline">
                            {deal.name}
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {deal.companyName || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={STAGE_CONFIG[deal.stage].badgeVariant} className="text-[10px]">
                            {deal.stageLabel}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-end font-semibold tabular-nums">
                          {primaryVal || "—"}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          {deal.ownerName || "Unassigned"}
                        </td>
                        <td className="py-3 px-4 text-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openMoveStage(deal)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            Move Stage
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* DESKTOP 7-COLUMN KANBAN BOARD (Visible on screens >= lg) */}
      <div className={viewMode === "board" ? "hidden lg:block space-y-2" : "hidden"}>
        <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
          <span>Showing all 7 export stages</span>
          <span className="inline-flex items-center gap-1">
            Scroll sideways to see all stages
            <ArrowRight className="h-3 w-3 rtl:rotate-180" />
          </span>
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 end-0 w-10 bg-gradient-to-l rtl:bg-gradient-to-r from-canvas to-transparent z-10" />
          <div className="flex gap-4 overflow-x-auto pb-6">
          {DEAL_STAGES.map((stg) => {
            const col = board.stages[stg];
            const cfg = STAGE_CONFIG[stg];
            const Icon = cfg.icon;

            return (
              <div
                key={stg}
                className={`w-72 flex-shrink-0 flex flex-col rounded-lg border ${cfg.borderClass} ${cfg.bgClass} p-3`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2 border-b border-border/60">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${cfg.colorClass}`} />
                    <span className="font-semibold text-xs text-foreground truncate" title={col.label}>
                      {col.label}
                    </span>
                  </div>
                  <Badge variant={cfg.badgeVariant} className="text-[10px] px-1.5 py-0.5">
                    {col.count}
                  </Badge>
                </div>

                {/* Subheader Value total */}
                <div className="pt-1.5 pb-2 text-[11px] text-muted-foreground font-medium flex justify-between">
                  <span>Total Value:</span>
                  <span className="text-foreground">
                    {col.totalValue > 0 ? formatCurrency(col.totalValue) : "—"}
                  </span>
                </div>

                {/* Deal Cards Container */}
                <div className="flex-1 space-y-2.5 overflow-y-auto max-h-[calc(100vh-320px)] pt-1 pr-0.5">
                  {col.deals.length === 0 ? (
                    <div className="rounded border border-dashed border-border/80 p-4 text-center text-xs text-muted-foreground">
                      No deals in this stage
                    </div>
                  ) : (
                    col.deals.map((deal) => (
                      <DealCard
                        key={deal.id}
                        deal={deal}
                        onMoveStage={() => openMoveStage(deal)}
                        formatCurrency={formatCurrency}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* MODAL: CREATE DEAL */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleCreateDeal}>
            <DialogHeader>
              <DialogTitle>Create New Deal</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {createError && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{createError}</div>
              )}

              <FormField label="Deal Name" required>
                <Input
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="e.g. 50-Ton Olive Oil Export Contract"
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Buyer Company" required>
                  <select
                    value={createCompanyId}
                    onChange={(e) => {
                      const nextCompanyId = e.target.value;
                      setCreateCompanyId(nextCompanyId);
                      const matchingContact = contactOptions.find(
                        (c) => c.companyId === nextCompanyId
                      );
                      setCreateContactId(matchingContact ? matchingContact.id : "");
                    }}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    required
                  >
                    <option value="">Select a company...</option>
                    {companyOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Primary Contact" required>
                  <select
                    value={createContactId}
                    onChange={(e) => setCreateContactId(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    required
                  >
                    <option value="">Select a contact...</option>
                    {(createCompanyId &&
                    contactOptions.some((c) => c.companyId === createCompanyId)
                      ? contactOptions.filter((c) => c.companyId === createCompanyId)
                      : contactOptions
                    ).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName}
                        {c.companyName ? ` (${c.companyName})` : ""}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              {(companyOptions.length === 0 || contactOptions.length === 0) && (
                <p className="text-[11px] text-warning">
                  Need a buyer first?{" "}
                  <Link href="/app/capture/new" className="underline font-medium">
                    Capture a lead
                  </Link>{" "}
                  or add a{" "}
                  <Link href="/app/companies" className="underline font-medium">
                    company &amp; contact
                  </Link>{" "}
                  before creating a deal.
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Initial Stage" required>
                  <select
                    value={createStage}
                    onChange={(e) => setCreateStage(e.target.value as DealStage)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {DEAL_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Expected Close Date">
                  <Input
                    type="date"
                    value={createCloseDate}
                    onChange={(e) => setCreateCloseDate(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormField label="Expected Value (Optional)">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={createValue}
                    onChange={(e) => setCreateValue(e.target.value)}
                    placeholder="e.g. 45000"
                  />
                </FormField>

                <FormField label="Currency">
                  <select
                    value={createCurrency}
                    onChange={(e) => setCreateCurrency(e.target.value)}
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

              <FormField label="Description / Context">
                <textarea
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  placeholder="Commercial specifics, export destination, delivery terms..."
                  className="w-full rounded-md border border-input bg-background p-2.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  rows={3}
                />
              </FormField>

              <p className="text-[11px] text-muted-foreground">
                Note: Initial creation registers an immutable entry into deal stage audit history. Deal values are never fabricated.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmittingCreate}>
                {isSubmittingCreate ? "Creating..." : "Create Deal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: MANUAL MOVE STAGE (Strict Manual Transition & Audit Log) */}
      <Dialog open={Boolean(stageModalDeal)} onOpenChange={(open) => !open && setStageModalDeal(null)}>
        <DialogContent className="max-w-md">
          {stageModalDeal && (
            <form onSubmit={handleConfirmStageChange}>
              <DialogHeader>
                <DialogTitle>Move Deal Stage</DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-3">
                {stageError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{stageError}</div>
                )}

                <div className="rounded-md border bg-muted/40 p-3 text-sm">
                  <div className="font-semibold text-foreground">{stageModalDeal.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Current Stage:</span>
                    <Badge variant="outline">{stageModalDeal.stageLabel}</Badge>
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
                        {STAGE_LABELS[s]} {s === stageModalDeal.stage ? "(Current)" : ""}
                      </option>
                    ))}
                  </select>
                </FormField>

                {targetStage === "lost" ? (
                  <FormField label="Reason for Lost Deal" required>
                    <textarea
                      value={lostReason}
                      onChange={(e) => setLostReason(e.target.value)}
                      placeholder="e.g. Buyer selected local competitor with lower logistics cost; target pricing not met..."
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
                      placeholder="e.g. Quotation accepted by purchasing director; moving to negotiation..."
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                      rows={2}
                    />
                  </FormField>
                )}

                <div className="rounded-md bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <p className="font-medium">Audit Compliance Guarantee:</p>
                  <p className="mt-0.5">
                    This transition is recorded with your identity ({stageModalDeal.ownerName || "Current User"}), timestamp, and transition note in the immutable audit log.
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStageModalDeal(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmittingStage || targetStage === stageModalDeal.stage}
                  variant={targetStage === "lost" ? "danger" : "default"}
                >
                  {isSubmittingStage ? "Updating..." : `Move to ${STAGE_LABELS[targetStage]}`}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Reusable Deal Card in Kanban Column
 */
function DealCard({
  deal,
  onMoveStage,
  formatCurrency,
}: {
  deal: DealItem;
  onMoveStage: () => void;
  formatCurrency: (amount: number | null, currency?: string) => string | null;
}) {
  const hasQuote =
    deal.latestQuoteTotal !== null && deal.latestQuoteTotal !== undefined;
  const formattedQuoteVal = hasQuote
    ? formatCurrency(
        deal.latestQuoteTotal ?? null,
        deal.latestQuoteCurrency || deal.currencyCode
      )
    : null;
  const formattedEstVal = formatCurrency(deal.expectedValue, deal.currencyCode);

  return (
    <Card className="p-3 text-xs shadow-sm hover:shadow transition-shadow border-border/80 bg-card group">
      {/* Title & Link */}
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/app/deals/${deal.id}`}
          className="font-medium text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug"
        >
          {deal.name}
        </Link>
      </div>

      {/* Company Name */}
      {deal.companyName && (
        <div className="mt-1 flex items-center gap-1.5 text-muted-foreground truncate">
          <Building className="h-3 w-3 shrink-0" />
          <span className="truncate">{deal.companyName}</span>
        </div>
      )}

      {/* Quote Value / Expected Value & Close Date */}
      <div className="mt-2.5 flex items-center justify-between border-t border-border/40 pt-2">
        <div className="min-w-0">
          {formattedQuoteVal ? (
            <>
              <div className="font-semibold text-foreground truncate">
                {formattedQuoteVal}
              </div>
              {formattedEstVal && (
                <div className="text-[10px] text-muted-foreground truncate">
                  Est. {formattedEstVal}
                </div>
              )}
            </>
          ) : formattedEstVal ? (
            <div className="font-semibold text-foreground truncate">
              {formattedEstVal}
            </div>
          ) : (
            <span className="text-muted-foreground font-normal">No value set</span>
          )}
        </div>

        {deal.expectedCloseDate && (
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Calendar className="h-3 w-3 shrink-0" />
            <span>{deal.expectedCloseDate}</span>
          </div>
        )}
      </div>

      {/* Owner and Actions */}
      <div className="mt-2 flex items-center justify-between pt-1">
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground truncate">
          <User className="h-3 w-3 shrink-0" />
          <span className="truncate max-w-[100px]">{deal.ownerName || "Unassigned"}</span>
        </div>

        {/* Keyboard-Accessible Manual Move Stage Button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onMoveStage}
          className="h-6 px-2 text-[10px] gap-1 group-hover:border-primary/50"
          title="Move Deal Stage"
        >
          <span>Move</span>
          <ArrowRight className="h-2.5 w-2.5" />
        </Button>
      </div>
    </Card>
  );
}
