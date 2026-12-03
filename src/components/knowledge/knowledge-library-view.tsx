"use client";

import * as React from "react";
import {
  BookOpen,
  Plus,
  Search,
  Lock,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Archive,
  History,
  Edit2,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { Role, canPublishKnowledge } from "@/lib/auth/permissions";
import {
  KnowledgeItemDetail,
  KnowledgeItemRecord,
} from "@/lib/services/knowledge";
import {
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_CATEGORY_LABELS,
  KnowledgeApprovalStatus,
  KnowledgeCategory,
  KnowledgeVisibility,
} from "@/lib/validation/knowledge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface KnowledgeLibraryViewProps {
  initialItems: KnowledgeItemRecord[];
  currentUserId: string;
  currentUserRole: Role;
}

export function KnowledgeLibraryView({
  initialItems,
  currentUserId,
  currentUserRole,
}: KnowledgeLibraryViewProps) {
  const canApprove = canPublishKnowledge(currentUserRole);
  const [items, setItems] = React.useState<KnowledgeItemRecord[]>(initialItems);
  const [activeCategory, setActiveCategory] = React.useState<KnowledgeCategory | "all">("all");
  const [visibilityFilter, setVisibilityFilter] = React.useState<KnowledgeVisibility | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<KnowledgeApprovalStatus | "all">("all");
  const [search, setSearch] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "success" | "danger"; text: string } | null>(null);

  // Create / Edit Modal
  const [isEditorOpen, setIsEditorOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<KnowledgeItemRecord | null>(null);
  const [formTitle, setFormTitle] = React.useState("");
  const [formCategory, setFormCategory] = React.useState<KnowledgeCategory>("product_spec");
  const [formVisibility, setFormVisibility] = React.useState<KnowledgeVisibility>("buyer_safe");
  const [formSku, setFormSku] = React.useState("");
  const [formContent, setFormContent] = React.useState("");
  const [formReviewDate, setFormReviewDate] = React.useState("");
  const [formExpiresDate, setFormExpiresDate] = React.useState("");
  const [formChangeNotes, setFormChangeNotes] = React.useState("");
  const [publishImmediately, setPublishImmediately] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Detail & Version History Modal
  const [detailItem, setDetailItem] = React.useState<KnowledgeItemDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = React.useState(false);

  const refreshItems = async () => {
    try {
      const res = await fetch("/api/knowledge");
      if (res.ok) {
        const json = await res.json();
        if (json.data?.items) {
          setItems(json.data.items);
        }
      }
    } catch (err) {
      console.error("Failed to refresh knowledge items:", err);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormTitle("");
    setFormCategory("product_spec");
    setFormVisibility("buyer_safe");
    setFormSku("");
    setFormContent("");
    setFormReviewDate("");
    setFormExpiresDate("");
    setFormChangeNotes("");
    setPublishImmediately(false);
    setFormError(null);
    setIsEditorOpen(true);
  };

  const openEditModal = (item: KnowledgeItemRecord) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormVisibility(item.visibility);
    setFormSku(item.skuCode || "");
    setFormContent(item.content);
    setFormReviewDate(item.reviewDueAt ? item.reviewDueAt.slice(0, 10) : "");
    setFormExpiresDate(item.expiresAt ? item.expiresAt.slice(0, 10) : "");
    setFormChangeNotes("");
    setPublishImmediately(false);
    setFormError(null);
    setIsEditorOpen(true);
  };

  const handleOpenDetail = async (itemId: string) => {
    try {
      setIsLoadingDetail(true);
      const res = await fetch(`/api/knowledge/${itemId}`);
      if (res.ok) {
        const json = await res.json();
        setDetailItem(json.data.item);
      }
    } catch (err) {
      console.error("Failed to load knowledge versions:", err);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const effectiveVisibility: KnowledgeVisibility =
      formCategory === "internal_guidance" ? "internal_only" : formVisibility;

    try {
      if (editingItem) {
        const res = await fetch(`/api/knowledge/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            category: formCategory,
            visibility: effectiveVisibility,
            sku_code: formSku.trim() || null,
            content: formContent.trim(),
            review_due_at: formReviewDate ? `${formReviewDate}T00:00:00.000Z` : null,
            expires_at: formExpiresDate ? `${formExpiresDate}T23:59:59.000Z` : null,
            change_notes: formChangeNotes.trim() || null,
          }),
        });
        if (!res.ok) {
          const errJson = await res.json();
          throw new Error(errJson.error || "Failed to update knowledge item");
        }
        setFeedback({
          type: "success",
          text:
            editingItem.approvalStatus === "approved"
              ? "New version saved as Draft for fresh Manager/Admin approval."
              : "Knowledge item updated cleanly.",
        });
      } else {
        const res = await fetch("/api/knowledge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            category: formCategory,
            visibility: effectiveVisibility,
            sku_code: formSku.trim() || null,
            content: formContent.trim(),
            review_due_at: formReviewDate ? `${formReviewDate}T00:00:00.000Z` : null,
            expires_at: formExpiresDate ? `${formExpiresDate}T23:59:59.000Z` : null,
            change_notes: formChangeNotes.trim() || null,
            publish_immediately: canApprove ? publishImmediately : false,
          }),
        });
        if (!res.ok) {
          const errJson = await res.json();
          throw new Error(errJson.error || "Failed to create knowledge item");
        }
        setFeedback({
          type: "success",
          text:
            canApprove && publishImmediately
              ? "Knowledge item published and approved for team use."
              : "Knowledge draft created and awaiting Manager/Admin approval.",
        });
      }

      setIsEditorOpen(false);
      await refreshItems();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to save knowledge item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusTransition = async (
    itemId: string,
    action: "approve" | "retire" | "reopen_draft"
  ) => {
    try {
      setFeedback(null);
      const res = await fetch(`/api/knowledge/${itemId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to change knowledge status");
      }

      setFeedback({
        type: "success",
        text:
          action === "approve"
            ? "Knowledge item approved and activated."
            : action === "retire"
            ? "Knowledge item retired and excluded from future AI drafts."
            : "Knowledge item moved back to Draft.",
      });
      await refreshItems();
    } catch (err: unknown) {
      setFeedback({
        type: "danger",
        text: err instanceof Error ? err.message : "Status update failed",
      });
    }
  };

  // Filtered view
  const filteredItems = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    return items.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) return false;
      if (visibilityFilter !== "all" && item.visibility !== visibilityFilter) return false;
      if (statusFilter !== "all" && item.approvalStatus !== statusFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.skuCode || ""} ${item.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, activeCategory, visibilityFilter, statusFilter, search]);

  // Summary counts
  const approvedBuyerSafeCount = items.filter(
    (i) => i.approvalStatus === "approved" && i.visibility === "buyer_safe" && !i.isExpired
  ).length;
  const pendingDraftCount = items.filter((i) => i.approvalStatus === "draft").length;
  const alertCount = items.filter(
    (i) => i.approvalStatus === "approved" && (i.isExpired || i.isExpiringSoon || i.isReviewDue)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <BookOpen className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Approved Company Knowledge
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Manage product specifications, certifications, buyer materials, templates, and internal sales playbooks.
          </p>
        </div>

        <Button onClick={openCreateModal} className="gap-1.5 shrink-0">
          <Plus className="h-4 w-4" />
          Add Knowledge Item
        </Button>
      </div>

      {/* AI Grounding & Privacy Notice */}
      <Alert variant="info">
        <div className="flex items-start gap-2.5 text-xs">
          <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-text-primary">AI Grounding & Visibility Boundary: </span>
            <span className="text-text-secondary">
              Dex AI only reads records marked <strong>Approved</strong> and <strong>Buyer-Safe</strong> that have not expired. Records marked{" "}
              <strong>Internal Only</strong>, <strong>Draft</strong>, <strong>Retired</strong>, or <strong>Expired</strong> are strictly excluded from customer emails and WhatsApp drafts.
            </span>
          </div>
        </div>
      </Alert>

      {feedback && (
        <Alert variant={feedback.type === "success" ? "success" : "danger"}>
          <p className="text-xs">{feedback.text}</p>
        </Alert>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 border-border bg-surface">
          <span className="text-[11px] font-medium text-text-muted block">Total Library Items</span>
          <span className="text-2xl font-bold text-text-primary tabular-nums">{items.length}</span>
        </Card>
        <Card className="p-3.5 border-success/30 bg-success/5">
          <span className="text-[11px] font-medium text-success block">AI-Ready Buyer-Safe</span>
          <span className="text-2xl font-bold text-success tabular-nums">{approvedBuyerSafeCount}</span>
        </Card>
        <Card className="p-3.5 border-warning/30 bg-warning/5">
          <span className="text-[11px] font-medium text-warning block">Drafts Pending Review</span>
          <span className="text-2xl font-bold text-text-primary tabular-nums">{pendingDraftCount}</span>
        </Card>
        <Card className="p-3.5 border-danger/30 bg-danger/5">
          <span className="text-[11px] font-medium text-danger block">Expiry / Review Alerts</span>
          <span className="text-2xl font-bold text-danger tabular-nums">{alertCount}</span>
        </Card>
      </div>

      {/* Category Filter Pills + Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={`px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors ${
              activeCategory === "all"
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
            }`}
          >
            All Categories
          </button>
          {KNOWLEDGE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
              }`}
            >
              {KNOWLEDGE_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-text-muted absolute start-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search specs, SKUs, certificates, templates..."
              className="ps-9 h-9 text-xs"
            />
          </div>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as KnowledgeVisibility | "all")}
            aria-label="Filter by visibility"
            className="rounded-control border border-border bg-surface px-3 h-9 text-xs text-text-primary"
          >
            <option value="all">All Visibility Scopes</option>
            <option value="buyer_safe">Buyer-Safe (AI Allowed)</option>
            <option value="internal_only">Internal Only (Blocked from Buyer AI)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as KnowledgeApprovalStatus | "all")}
            aria-label="Filter by approval status"
            className="rounded-control border border-border bg-surface px-3 h-9 text-xs text-text-primary"
          >
            <option value="all">All Approval Statuses</option>
            <option value="approved">Approved</option>
            <option value="draft">Draft</option>
            <option value="retired">Retired</option>
          </select>
        </div>
      </div>

      {/* Knowledge Cards Grid */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No matching knowledge records"
          description={
            items.length === 0
              ? "Add your organization's approved product specifications, certificates (ISO/Halal/Origin), buyer materials, and internal playbooks."
              : "Adjust your category, visibility, or status filters to see matching items."
          }
          action={
            <Button type="button" onClick={openCreateModal} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add Knowledge Item
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const isOwner = item.ownerUserId === currentUserId || item.createdBy === currentUserId;
            const canEditItem = canApprove || (isOwner && item.approvalStatus === "draft");

            return (
              <Card
                key={item.id}
                className="p-5 border-border bg-surface flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px]">
                        {KNOWLEDGE_CATEGORY_LABELS[item.category]}
                      </Badge>

                      {item.visibility === "internal_only" ? (
                        <Badge variant="warning" className="text-[10px] gap-1">
                          <Lock className="h-2.5 w-2.5" />
                          Internal Only (Blocked from Buyer AI)
                        </Badge>
                      ) : (
                        <Badge variant="info" className="text-[10px] gap-1">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          Buyer-Safe
                        </Badge>
                      )}

                      {item.approvalStatus === "approved" ? (
                        <Badge variant="success" className="text-[10px]">
                          Approved
                        </Badge>
                      ) : item.approvalStatus === "retired" ? (
                        <Badge variant="secondary" className="text-[10px]">
                          Retired
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="text-[10px]">
                          Draft
                        </Badge>
                      )}

                      <Badge variant="outline" className="font-mono text-[10px] tabular-nums">
                        v{item.currentVersion}
                      </Badge>
                    </div>

                    {item.skuCode && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-surface-muted text-text-secondary">
                        SKU: {item.skuCode}
                      </span>
                    )}
                  </div>

                  {/* Title & Snippet */}
                  <div>
                    <h3 className="text-sm font-bold text-text-primary">{item.title}</h3>
                    <p className="mt-1.5 text-xs text-text-secondary line-clamp-3 whitespace-pre-line">
                      {item.content}
                    </p>
                  </div>

                  {/* Expiry / Review Alerts */}
                  {(item.isExpired || item.isExpiringSoon || item.isReviewDue) && (
                    <div
                      className={`rounded-control px-3 py-2 text-[11px] flex items-center gap-2 border ${
                        item.isExpired
                          ? "bg-danger/10 border-danger/30 text-danger"
                          : "bg-warning/10 border-warning/30 text-warning"
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {item.isExpired
                          ? `Expired on ${new Date(item.expiresAt!).toLocaleDateString()} — Excluded from AI buyer drafts until updated.`
                          : item.isExpiringSoon
                          ? `Expires soon on ${new Date(item.expiresAt!).toLocaleDateString()} — Schedule renewal.`
                          : `Review due ${new Date(item.reviewDueAt!).toLocaleDateString()}.`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Metadata + Actions Footer */}
                <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="text-text-muted space-y-0.5">
                    <div>
                      Owner: <span className="font-medium text-text-secondary">{item.ownerName || "Member"}</span>
                    </div>
                    {item.approvedAt && (
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        <span>
                          Approved {new Date(item.approvedAt).toLocaleDateString()}
                          {item.approvedByName ? ` by ${item.approvedByName}` : ""}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] px-2.5 gap-1"
                      onClick={() => handleOpenDetail(item.id)}
                    >
                      <History className="h-3 w-3" />
                      History
                    </Button>

                    {canEditItem && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px] px-2.5 gap-1"
                        onClick={() => openEditModal(item)}
                      >
                        <Edit2 className="h-3 w-3" />
                        Edit
                      </Button>
                    )}

                    {canApprove && item.approvalStatus === "draft" && !item.isExpired && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 text-[11px] px-2.5 gap-1"
                        onClick={() => handleStatusTransition(item.id, "approve")}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Approve
                      </Button>
                    )}

                    {canApprove && item.approvalStatus === "approved" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px] px-2.5 gap-1 text-text-secondary"
                        onClick={() => handleStatusTransition(item.id, "retire")}
                      >
                        <Archive className="h-3 w-3" />
                        Retire
                      </Button>
                    )}

                    {canApprove && item.approvalStatus === "retired" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-[11px] px-2.5 gap-1"
                        onClick={() => handleStatusTransition(item.id, "reopen_draft")}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reopen Draft
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* MODAL: CREATE / EDIT KNOWLEDGE ITEM */}
      <Dialog open={isEditorOpen} onOpenChange={setIsEditorOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSubmitForm}>
            <DialogHeader>
              <DialogTitle>
                {editingItem ? `Edit Knowledge Item (v${editingItem.currentVersion})` : "Add Knowledge Item"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-3">
              {formError && (
                <div className="rounded-md bg-destructive/10 p-3 text-xs text-destructive">{formError}</div>
              )}

              {editingItem?.approvalStatus === "approved" && (
                <Alert variant="warning">
                  <p className="text-[11px]">
                    Editing an approved record snapshots Version {editingItem.currentVersion + 1} as a Draft so a Manager or Admin can review and re-approve it.
                  </p>
                </Alert>
              )}

              <FormField label="Title" required>
                <Input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. ISO 22000 Food Safety Certificate / 500g Durum Wheat Spec"
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField label="Category" required>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const next = e.target.value as KnowledgeCategory;
                      setFormCategory(next);
                      if (next === "internal_guidance") {
                        setFormVisibility("internal_only");
                      }
                    }}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-sm"
                  >
                    {KNOWLEDGE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {KNOWLEDGE_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Visibility Scope" required>
                  <select
                    value={formCategory === "internal_guidance" ? "internal_only" : formVisibility}
                    onChange={(e) => setFormVisibility(e.target.value as KnowledgeVisibility)}
                    disabled={formCategory === "internal_guidance"}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-sm disabled:bg-muted"
                  >
                    <option value="buyer_safe">Buyer-Safe (Eligible for Customer AI Drafts)</option>
                    <option value="internal_only">Internal Only (Blocked from Buyer AI)</option>
                  </select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Optional SKU / Ref Code">
                  <Input
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    placeholder="e.g. SKU-500-SPAG"
                    className="text-xs font-mono"
                  />
                </FormField>
                <FormField label="Review Due Date">
                  <Input
                    type="date"
                    value={formReviewDate}
                    onChange={(e) => setFormReviewDate(e.target.value)}
                    className="text-xs tabular-nums"
                  />
                </FormField>
                <FormField label="Certificate / Fact Expiry">
                  <Input
                    type="date"
                    value={formExpiresDate}
                    onChange={(e) => setFormExpiresDate(e.target.value)}
                    className="text-xs tabular-nums"
                  />
                </FormField>
              </div>

              <FormField label="Approved Specification / Policy Content" required>
                <Textarea
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Enter exact approved facts, packing configurations, certification scope, or template wording..."
                  required
                  className="text-xs"
                />
              </FormField>

              <FormField label="Version Change Notes">
                <Input
                  value={formChangeNotes}
                  onChange={(e) => setFormChangeNotes(e.target.value)}
                  placeholder="Optional summary of why this version was created or updated..."
                  className="text-xs"
                />
              </FormField>

              {!editingItem && canApprove && (
                <label className="flex items-center gap-2 rounded-md border p-3 cursor-pointer hover:bg-muted/40 text-xs">
                  <input
                    type="checkbox"
                    checked={publishImmediately}
                    onChange={(e) => setPublishImmediately(e.target.checked)}
                    className="h-4 w-4 rounded border-input text-primary"
                  />
                  <span className="font-medium text-text-primary">
                    Approve & Publish immediately (skip draft queue)
                  </span>
                </label>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditorOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : editingItem ? "Save Version" : "Create Item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: DETAIL & VERSION HISTORY */}
      <Dialog
        open={Boolean(detailItem) || isLoadingDetail}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{detailItem?.title || "Loading Knowledge History..."}</DialogTitle>
          </DialogHeader>

          {isLoadingDetail ? (
            <div className="py-8 text-center text-xs text-text-muted">Loading version history...</div>
          ) : detailItem ? (
            <div className="space-y-4 py-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{KNOWLEDGE_CATEGORY_LABELS[detailItem.category]}</Badge>
                <Badge variant={detailItem.visibility === "buyer_safe" ? "info" : "warning"}>
                  {detailItem.visibility === "buyer_safe" ? "Buyer-Safe" : "Internal Only"}
                </Badge>
                <Badge variant={detailItem.approvalStatus === "approved" ? "success" : "warning"}>
                  {detailItem.approvalStatus}
                </Badge>
                <Badge variant="outline" className="font-mono">
                  v{detailItem.currentVersion}
                </Badge>
              </div>

              <div className="rounded-md border border-border bg-canvas p-4 whitespace-pre-wrap leading-relaxed text-text-primary">
                {detailItem.content}
              </div>

              <div className="space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-[10px] text-text-muted">
                  Immutable Version History ({detailItem.versions.length})
                </h4>
                <div className="space-y-2">
                  {detailItem.versions.map((v) => (
                    <div key={v.id} className="rounded-md border border-border p-3 space-y-1 bg-surface">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-text-primary">
                          Version {v.versionNumber} — {v.visibility === "buyer_safe" ? "Buyer-Safe" : "Internal Only"}
                        </span>
                        <span className="text-[10px] text-text-muted">
                          {new Date(v.createdAt).toLocaleString()} {v.creatorName ? `• ${v.creatorName}` : ""}
                        </span>
                      </div>
                      {v.changeNotes && (
                        <p className="text-[11px] text-primary font-medium">{v.changeNotes}</p>
                      )}
                      <p className="text-[11px] text-text-secondary whitespace-pre-wrap">{v.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailItem(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
