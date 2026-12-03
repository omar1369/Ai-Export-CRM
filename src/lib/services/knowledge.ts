import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError, canPublishKnowledge } from "@/lib/auth/authorization";
import {
  CreateKnowledgeItemInput,
  KnowledgeApprovalStatus,
  KnowledgeCategory,
  KnowledgeVisibility,
  UpdateKnowledgeItemInput,
} from "@/lib/validation/knowledge";

export interface KnowledgeItemRecord {
  id: string;
  organizationId: string;
  title: string;
  category: KnowledgeCategory;
  visibility: KnowledgeVisibility;
  approvalStatus: KnowledgeApprovalStatus;
  currentVersion: number;
  skuCode: string | null;
  content: string;
  ownerUserId: string;
  ownerName: string | null;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  reviewDueAt: string | null;
  expiresAt: string | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  isReviewDue: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeVersionRecord {
  id: string;
  knowledgeItemId: string;
  versionNumber: number;
  title: string;
  content: string;
  visibility: KnowledgeVisibility;
  changeNotes: string | null;
  createdBy: string;
  creatorName: string | null;
  createdAt: string;
}

export interface KnowledgeItemDetail extends KnowledgeItemRecord {
  versions: KnowledgeVersionRecord[];
}

export interface ApprovedAiKnowledgeItem {
  id: string;
  title: string;
  category: KnowledgeCategory;
  version: number;
  skuCode: string | null;
  content: string;
  expiresAt: string | null;
}

const EXPIRING_SOON_DAYS = 30;

function normalizeDateTimestamp(input?: string | null): string | null {
  if (!input || !input.trim()) return null;
  const parsed = new Date(input.trim());
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function computeAlertFlags(
  reviewDueAt: string | null,
  expiresAt: string | null,
  now = new Date()
) {
  const nowMs = now.getTime();
  const soonThresholdMs = nowMs + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000;

  const expiresMs = expiresAt ? new Date(expiresAt).getTime() : null;
  const reviewMs = reviewDueAt ? new Date(reviewDueAt).getTime() : null;

  const isExpired = expiresMs !== null && !Number.isNaN(expiresMs) && expiresMs <= nowMs;
  const isExpiringSoon =
    expiresMs !== null && !Number.isNaN(expiresMs) && expiresMs > nowMs && expiresMs <= soonThresholdMs;
  const isReviewDue =
    reviewMs !== null && !Number.isNaN(reviewMs) && reviewMs <= soonThresholdMs;

  return { isExpired, isExpiringSoon, isReviewDue };
}

function mapKnowledgeItemRow(row: Record<string, unknown>): KnowledgeItemRecord {
  const reviewDueAt = row.review_due_at ? String(row.review_due_at) : null;
  const expiresAt = row.expires_at ? String(row.expires_at) : null;
  const alerts = computeAlertFlags(reviewDueAt, expiresAt);

  const owner = row.owner as { full_name?: string } | null | undefined;
  const approver = row.approver as { full_name?: string } | null | undefined;

  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    title: String(row.title),
    category: row.category as KnowledgeCategory,
    visibility: row.visibility as KnowledgeVisibility,
    approvalStatus: row.approval_status as KnowledgeApprovalStatus,
    currentVersion: Number(row.current_version) || 1,
    skuCode: row.sku_code ? String(row.sku_code) : null,
    content: String(row.content),
    ownerUserId: String(row.owner_user_id),
    ownerName: owner?.full_name || null,
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    approvedByName: approver?.full_name || null,
    approvedAt: row.approved_at ? String(row.approved_at) : null,
    reviewDueAt,
    expiresAt,
    ...alerts,
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/**
 * Lists all knowledge items for an organization with optional filtering.
 */
export async function listKnowledgeItems(
  orgId: string,
  filters: {
    category?: string;
    visibility?: string;
    approvalStatus?: string;
    search?: string;
  } = {}
): Promise<KnowledgeItemRecord[]> {
  const supabase = await createClient();

  let query = supabase
    .from("knowledge_items")
    .select(
      `
      id,
      organization_id,
      title,
      category,
      visibility,
      approval_status,
      current_version,
      sku_code,
      content,
      owner_user_id,
      approved_by,
      approved_at,
      review_due_at,
      expires_at,
      created_by,
      created_at,
      updated_at,
      owner:profiles!knowledge_items_owner_user_id_fkey (full_name),
      approver:profiles!knowledge_items_approved_by_fkey (full_name)
    `
    )
    .eq("organization_id", orgId);

  if (filters.category && filters.category !== "all") {
    query = query.eq("category", filters.category);
  }
  if (filters.visibility && filters.visibility !== "all") {
    query = query.eq("visibility", filters.visibility);
  }
  if (filters.approvalStatus && filters.approvalStatus !== "all") {
    query = query.eq("approval_status", filters.approvalStatus);
  }
  if (filters.search && filters.search.trim()) {
    const s = filters.search.trim();
    query = query.or(`title.ilike.%${s}%,sku_code.ilike.%${s}%,content.ilike.%${s}%`);
  }

  query = query.order("updated_at", { ascending: false });

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list knowledge items: ${error.message}`);
  }

  return ((data || []) as unknown as Array<Record<string, unknown>>).map(mapKnowledgeItemRow);
}

/**
 * Retrieves a single knowledge item along with its immutable version history.
 */
export async function getKnowledgeItemById(
  orgId: string,
  itemId: string
): Promise<KnowledgeItemDetail> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("knowledge_items")
    .select(
      `
      id,
      organization_id,
      title,
      category,
      visibility,
      approval_status,
      current_version,
      sku_code,
      content,
      owner_user_id,
      approved_by,
      approved_at,
      review_due_at,
      expires_at,
      created_by,
      created_at,
      updated_at,
      owner:profiles!knowledge_items_owner_user_id_fkey (full_name),
      approver:profiles!knowledge_items_approved_by_fkey (full_name)
    `
    )
    .eq("organization_id", orgId)
    .eq("id", itemId)
    .single();

  if (error || !data) {
    throw new Error("Knowledge item not found or inaccessible.");
  }

  const { data: versionsData } = await supabase
    .from("knowledge_versions")
    .select(
      `
      id,
      knowledge_item_id,
      version_number,
      title,
      content,
      visibility,
      change_notes,
      created_by,
      created_at,
      creator:profiles!knowledge_versions_created_by_fkey (full_name)
    `
    )
    .eq("organization_id", orgId)
    .eq("knowledge_item_id", itemId)
    .order("version_number", { ascending: false });

  const mapped = mapKnowledgeItemRow(data as unknown as Record<string, unknown>);
  const versions: KnowledgeVersionRecord[] = (
    (versionsData || []) as unknown as Array<Record<string, unknown>>
  ).map((v) => {
    const creator = v.creator as { full_name?: string } | null | undefined;
    return {
      id: String(v.id),
      knowledgeItemId: String(v.knowledge_item_id),
      versionNumber: Number(v.version_number),
      title: String(v.title),
      content: String(v.content),
      visibility: v.visibility as KnowledgeVisibility,
      changeNotes: v.change_notes ? String(v.change_notes) : null,
      createdBy: String(v.created_by),
      creatorName: creator?.full_name || null,
      createdAt: String(v.created_at),
    };
  });

  return {
    ...mapped,
    versions,
  };
}

/**
 * Creates a new knowledge item and snapshots Version 1.
 * Internal guidance is strictly locked to 'internal_only'.
 * Only Managers and Admins can publish immediately; employees always create drafts.
 */
export async function createKnowledgeItem(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: CreateKnowledgeItemInput
): Promise<KnowledgeItemDetail> {
  const canPublish = canPublishKnowledge(callerRole);
  if (input.publish_immediately && !canPublish) {
    throw new ForbiddenError(
      "Only Administrators or Trade Managers can publish approved company knowledge."
    );
  }

  const effectiveVisibility: KnowledgeVisibility =
    input.category === "internal_guidance" ? "internal_only" : input.visibility;

  const initialStatus: KnowledgeApprovalStatus =
    input.publish_immediately && canPublish ? "approved" : "draft";

  const now = new Date().toISOString();
  const supabase = await createClient();

  const { data: created, error } = await supabase
    .from("knowledge_items")
    .insert({
      organization_id: orgId,
      title: input.title.trim(),
      category: input.category,
      visibility: effectiveVisibility,
      approval_status: initialStatus,
      current_version: 1,
      sku_code: input.sku_code?.trim() || null,
      content: input.content.trim(),
      owner_user_id: userId,
      approved_by: initialStatus === "approved" ? userId : null,
      approved_at: initialStatus === "approved" ? now : null,
      review_due_at: normalizeDateTimestamp(input.review_due_at),
      expires_at: normalizeDateTimestamp(input.expires_at),
      created_by: userId,
      updated_at: now,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`Failed to create knowledge item: ${error?.message || "Unknown error"}`);
  }

  const { error: verError } = await supabase.from("knowledge_versions").insert({
    organization_id: orgId,
    knowledge_item_id: created.id,
    version_number: 1,
    title: input.title.trim(),
    content: input.content.trim(),
    visibility: effectiveVisibility,
    change_notes: input.change_notes?.trim() || "Initial draft created.",
    created_by: userId,
  });

  if (verError) {
    throw new Error(`Failed to snapshot initial knowledge version: ${verError.message}`);
  }

  return getKnowledgeItemById(orgId, created.id);
}

/**
 * Updates a knowledge item, snapshots a new immutable version, and requires
 * fresh approval whenever substantive content/visibility changes on an approved item.
 */
export async function updateKnowledgeItem(
  orgId: string,
  userId: string,
  callerRole: Role,
  itemId: string,
  input: UpdateKnowledgeItemInput
): Promise<KnowledgeItemDetail> {
  const existing = await getKnowledgeItemById(orgId, itemId);
  const isApprover = canPublishKnowledge(callerRole);
  const isOwner = existing.ownerUserId === userId || existing.createdBy === userId;

  if (!isApprover) {
    if (!isOwner) {
      throw new ForbiddenError("You can only edit knowledge drafts that you created.");
    }
    if (existing.approvalStatus !== "draft") {
      throw new ForbiddenError(
        "Approved or retired knowledge items can only be modified by Managers or Administrators."
      );
    }
  }

  const nextCategory = input.category || existing.category;
  const nextVisibility: KnowledgeVisibility =
    nextCategory === "internal_guidance"
      ? "internal_only"
      : input.visibility || existing.visibility;
  const nextTitle = input.title !== undefined ? input.title.trim() : existing.title;
  const nextContent = input.content !== undefined ? input.content.trim() : existing.content;
  const nextSku =
    input.sku_code !== undefined ? input.sku_code?.trim() || null : existing.skuCode;
  const nextReviewDueAt =
    input.review_due_at !== undefined
      ? normalizeDateTimestamp(input.review_due_at)
      : existing.reviewDueAt;
  const nextExpiresAt =
    input.expires_at !== undefined ? normalizeDateTimestamp(input.expires_at) : existing.expiresAt;

  const contentChanged =
    nextTitle !== existing.title ||
    nextContent !== existing.content ||
    nextVisibility !== existing.visibility ||
    nextCategory !== existing.category;

  const nextVersion = contentChanged ? existing.currentVersion + 1 : existing.currentVersion;
  const nextStatus: KnowledgeApprovalStatus =
    contentChanged && existing.approvalStatus === "approved" ? "draft" : existing.approvalStatus;

  const now = new Date().toISOString();
  const supabase = await createClient();

  const { error: updateError } = await supabase
    .from("knowledge_items")
    .update({
      title: nextTitle,
      category: nextCategory,
      visibility: nextVisibility,
      approval_status: nextStatus,
      current_version: nextVersion,
      sku_code: nextSku,
      content: nextContent,
      approved_by: nextStatus === "draft" ? null : existing.approvedBy,
      approved_at: nextStatus === "draft" ? null : existing.approvedAt,
      review_due_at: nextReviewDueAt,
      expires_at: nextExpiresAt,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", itemId);

  if (updateError) {
    throw new Error(`Failed to update knowledge item: ${updateError.message}`);
  }

  if (contentChanged) {
    await supabase.from("knowledge_versions").insert({
      organization_id: orgId,
      knowledge_item_id: itemId,
      version_number: nextVersion,
      title: nextTitle,
      content: nextContent,
      visibility: nextVisibility,
      change_notes:
        input.change_notes?.trim() ||
        (existing.approvalStatus === "approved"
          ? `Edited approved knowledge to v${nextVersion}; moved to Draft pending re-approval.`
          : `Updated draft to v${nextVersion}.`),
      created_by: userId,
    });
  }

  return getKnowledgeItemById(orgId, itemId);
}

/**
 * Transitions knowledge approval status ('approve', 'retire', 'reopen_draft').
 * STRICT RULE: Admin or Manager only!
 */
export async function transitionKnowledgeStatus(
  orgId: string,
  userId: string,
  callerRole: Role,
  itemId: string,
  action: "approve" | "retire" | "reopen_draft"
): Promise<KnowledgeItemDetail> {
  if (!canPublishKnowledge(callerRole)) {
    throw new ForbiddenError(
      "Only Administrators or Trade Managers can approve or retire company knowledge."
    );
  }

  const existing = await getKnowledgeItemById(orgId, itemId);
  const now = new Date().toISOString();
  const supabase = await createClient();

  let nextStatus: KnowledgeApprovalStatus = "draft";
  let approvedBy: string | null = existing.approvedBy;
  let approvedAt: string | null = existing.approvedAt;

  if (action === "approve") {
    if (existing.isExpired) {
      throw new Error(
        "Cannot approve an expired knowledge item. Update or clear the expiry date first."
      );
    }
    nextStatus = "approved";
    approvedBy = userId;
    approvedAt = now;
  } else if (action === "retire") {
    nextStatus = "retired";
  } else {
    nextStatus = "draft";
    approvedBy = null;
    approvedAt = null;
  }

  const { error } = await supabase
    .from("knowledge_items")
    .update({
      approval_status: nextStatus,
      approved_by: approvedBy,
      approved_at: approvedAt,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", itemId);

  if (error) {
    throw new Error(`Failed to update knowledge status: ${error.message}`);
  }

  return getKnowledgeItemById(orgId, itemId);
}

/**
 * Deletes a knowledge item. Strictly Admin or Manager only.
 */
export async function deleteKnowledgeItem(
  orgId: string,
  callerRole: Role,
  itemId: string
): Promise<void> {
  if (!canPublishKnowledge(callerRole)) {
    throw new ForbiddenError("Only Administrators or Trade Managers can delete knowledge items.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("knowledge_items")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", itemId);

  if (error) {
    throw new Error(`Failed to delete knowledge item: ${error.message}`);
  }
}

/**
 * Pure filter function isolating safe buyer knowledge for AI context injection.
 * Enforces:
 * - approvalStatus === 'approved'
 * - visibility === 'buyer_safe' (blocks 'internal_only')
 * - not expired (expiresAt === null || expiresAt > now)
 */
export function filterSafeKnowledgeForBuyerAi(
  items: KnowledgeItemRecord[],
  now = new Date()
): ApprovedAiKnowledgeItem[] {
  const nowMs = now.getTime();
  return items
    .filter((item) => {
      if (item.approvalStatus !== "approved") return false;
      if (item.visibility !== "buyer_safe") return false;
      if (item.expiresAt) {
        const exp = new Date(item.expiresAt).getTime();
        if (!Number.isNaN(exp) && exp <= nowMs) return false;
      }
      return true;
    })
    .slice(0, 20)
    .map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      version: item.currentVersion,
      skuCode: item.skuCode,
      content: item.content.slice(0, 1200),
      expiresAt: item.expiresAt,
    }));
}

/**
 * Fetches approved, non-expired, buyer-safe knowledge snippets for AI customer drafting.
 * Strictly tenant-scoped and blocks 'internal_only', 'draft', 'retired', and expired records.
 */
export async function getApprovedKnowledgeForAi(
  orgId: string
): Promise<ApprovedAiKnowledgeItem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("knowledge_items")
    .select(
      "id, organization_id, title, category, visibility, approval_status, current_version, sku_code, content, owner_user_id, approved_by, approved_at, review_due_at, expires_at, created_by, created_at, updated_at"
    )
    .eq("organization_id", orgId)
    .eq("approval_status", "approved")
    .eq("visibility", "buyer_safe")
    .order("updated_at", { ascending: false })
    .limit(40);

  if (error || !data) {
    return [];
  }

  const mapped = (data as unknown as Array<Record<string, unknown>>).map(mapKnowledgeItemRow);
  return filterSafeKnowledgeForBuyerAi(mapped);
}
