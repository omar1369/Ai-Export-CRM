import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError, canPublishKnowledge } from "@/lib/auth/authorization";
import { ARTWORK_STATUS_LABELS, ArtworkStatus } from "@/lib/validation/artworks";

export interface ArtworkVersionRecord {
  id: string;
  artworkId: string;
  versionNumber: number;
  fileName: string;
  storagePath: string;
  mimeType: string | null;
  fileSizeBytes: number | null;
  statusSnapshot: string;
  changeNotes: string | null;
  isLocked: boolean;
  signedUrl: string | null;
  createdAt: string;
}

export interface ArtworkRecord {
  id: string;
  organizationId: string;
  dealId: string | null;
  dealName: string | null;
  contactId: string | null;
  skuCode: string | null;
  productName: string;
  packagingFormat: string | null;
  currentVersion: number;
  status: ArtworkStatus;
  statusLabel: string;
  approvedFileLocked: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  approvalEvidenceNotes: string | null;
  confirmedProductionDate: string | null;
  confirmedDispatchDate: string | null;
  ownerUserId: string;
  ownerName: string | null;
  versions: ArtworkVersionRecord[];
  createdAt: string;
  updatedAt: string;
}

export async function listArtworks(
  orgId: string,
  filters: { dealId?: string; status?: string; search?: string } = {}
): Promise<ArtworkRecord[]> {
  const supabase = await createClient();

  let query = supabase
    .from("artworks")
    .select(
      `
      *,
      deals (id, name),
      owner:profiles!artworks_owner_user_id_fkey (full_name),
      artwork_versions (*)
    `
    )
    .eq("organization_id", orgId);

  if (filters.dealId) query = query.eq("deal_id", filters.dealId);
  if (filters.status && filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.search && filters.search.trim()) {
    const s = filters.search.trim();
    query = query.or(`product_name.ilike.%${s}%,sku_code.ilike.%${s}%`);
  }

  query = query.order("updated_at", { ascending: false });
  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list artworks: ${error.message}`);
  }

  const results: ArtworkRecord[] = [];
  for (const row of (data || []) as unknown as Array<Record<string, unknown>>) {
    const status = (row.status as ArtworkStatus) || "preparing";
    const deal = row.deals as { name?: string } | null;
    const owner = row.owner as { full_name?: string } | null;
    const rawVersions = Array.isArray(row.artwork_versions)
      ? (row.artwork_versions as Array<Record<string, unknown>>)
      : [];

    const sortedVersions = [...rawVersions].sort(
      (a, b) => Number(b.version_number) - Number(a.version_number)
    );

    const versions: ArtworkVersionRecord[] = [];
    for (const v of sortedVersions) {
      let signedUrl: string | null = null;
      const path = String(v.storage_path || "");
      if (path && !path.startsWith("manual://")) {
        try {
          const { data: signed } = await supabase.storage
            .from("artwork-files")
            .createSignedUrl(path, 300);
          signedUrl = signed?.signedUrl || null;
        } catch {
          signedUrl = null;
        }
      }

      versions.push({
        id: String(v.id),
        artworkId: String(v.artwork_id),
        versionNumber: Number(v.version_number),
        fileName: String(v.file_name),
        storagePath: path,
        mimeType: v.mime_type ? String(v.mime_type) : null,
        fileSizeBytes: v.file_size_bytes ? Number(v.file_size_bytes) : null,
        statusSnapshot: String(v.status_snapshot),
        changeNotes: v.change_notes ? String(v.change_notes) : null,
        isLocked: Boolean(v.is_locked),
        signedUrl,
        createdAt: String(v.created_at),
      });
    }

    results.push({
      id: String(row.id),
      organizationId: String(row.organization_id),
      dealId: row.deal_id ? String(row.deal_id) : null,
      dealName: deal?.name || null,
      contactId: row.contact_id ? String(row.contact_id) : null,
      skuCode: row.sku_code ? String(row.sku_code) : null,
      productName: String(row.product_name),
      packagingFormat: row.packaging_format ? String(row.packaging_format) : null,
      currentVersion: Number(row.current_version) || 1,
      status,
      statusLabel: ARTWORK_STATUS_LABELS[status] || status,
      approvedFileLocked: Boolean(row.approved_file_locked),
      approvedBy: row.approved_by ? String(row.approved_by) : null,
      approvedAt: row.approved_at ? String(row.approved_at) : null,
      approvalEvidenceNotes: row.approval_evidence_notes ? String(row.approval_evidence_notes) : null,
      confirmedProductionDate: row.confirmed_production_date ? String(row.confirmed_production_date) : null,
      confirmedDispatchDate: row.confirmed_dispatch_date ? String(row.confirmed_dispatch_date) : null,
      ownerUserId: String(row.owner_user_id),
      ownerName: owner?.full_name || null,
      versions,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    });
  }

  return results;
}

export async function createArtworkRecord(
  orgId: string,
  userId: string,
  input: {
    deal_id?: string | null;
    contact_id?: string | null;
    sku_code?: string | null;
    product_name: string;
    packaging_format?: string | null;
    confirmed_production_date?: string | null;
    confirmed_dispatch_date?: string | null;
    file_name: string;
    storage_path: string;
    mime_type?: string | null;
    file_size_bytes?: number | null;
    change_notes?: string | null;
  }
): Promise<ArtworkRecord> {
  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("artworks")
    .insert({
      organization_id: orgId,
      deal_id: input.deal_id || null,
      contact_id: input.contact_id || null,
      sku_code: input.sku_code?.trim() || null,
      product_name: input.product_name.trim(),
      packaging_format: input.packaging_format?.trim() || null,
      current_version: 1,
      status: "preparing",
      approved_file_locked: false,
      confirmed_production_date: input.confirmed_production_date?.slice(0, 10) || null,
      confirmed_dispatch_date: input.confirmed_dispatch_date?.slice(0, 10) || null,
      owner_user_id: userId,
      created_by: userId,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`Failed to create artwork: ${error?.message || "Unknown error"}`);
  }

  await supabase.from("artwork_versions").insert({
    organization_id: orgId,
    artwork_id: created.id,
    version_number: 1,
    file_name: input.file_name.trim(),
    storage_path: input.storage_path.trim(),
    mime_type: input.mime_type || null,
    file_size_bytes: input.file_size_bytes ?? null,
    status_snapshot: "preparing",
    change_notes: input.change_notes?.trim() || "Initial artwork uploaded (v1).",
    is_locked: false,
    uploaded_by: userId,
  });

  const all = await listArtworks(orgId);
  const found = all.find((a) => a.id === created.id);
  if (!found) throw new Error("Failed to reload created artwork");
  return found;
}

/**
 * Updates artwork status or uploads a replacement version.
 * Replacing an Approved artwork locks all prior approved versions and spawns
 * v(N+1) reset to 'internal_review' requiring fresh approval (Gate #5).
 */
export async function updateArtworkRecord(
  orgId: string,
  userId: string,
  callerRole: Role,
  artworkId: string,
  input: {
    status?: ArtworkStatus;
    approval_evidence_notes?: string | null;
    confirmed_production_date?: string | null;
    confirmed_dispatch_date?: string | null;
    new_version?: {
      file_name: string;
      storage_path: string;
      mime_type?: string | null;
      file_size_bytes?: number | null;
      change_notes?: string | null;
    };
  }
): Promise<ArtworkRecord> {
  const all = await listArtworks(orgId);
  const existing = all.find((a) => a.id === artworkId);
  if (!existing) {
    throw new Error("Artwork not found or inaccessible.");
  }

  const isApprover = canPublishKnowledge(callerRole); // Admin or Manager
  if (!isApprover && existing.ownerUserId !== userId) {
    throw new ForbiddenError("You can only modify artworks you own.");
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  // Handle new file version upload (automatically increments version & resets approval if locked)
  if (input.new_version) {
    const nextVersion = existing.currentVersion + 1;
    const nextStatus: ArtworkStatus = "internal_review";

    await supabase.from("artwork_versions").insert({
      organization_id: orgId,
      artwork_id: artworkId,
      version_number: nextVersion,
      file_name: input.new_version.file_name.trim(),
      storage_path: input.new_version.storage_path.trim(),
      mime_type: input.new_version.mime_type || null,
      file_size_bytes: input.new_version.file_size_bytes ?? null,
      status_snapshot: nextStatus,
      change_notes:
        input.new_version.change_notes?.trim() ||
        (existing.status === "approved"
          ? `Replaced locked v${existing.currentVersion}; spawned v${nextVersion} requiring fresh approval.`
          : `Uploaded artwork v${nextVersion}.`),
      is_locked: false,
      uploaded_by: userId,
    });

    await supabase
      .from("artworks")
      .update({
        current_version: nextVersion,
        status: nextStatus,
        approved_file_locked: false,
        approved_by: null,
        approved_at: null,
        confirmed_production_date:
          input.confirmed_production_date !== undefined
            ? input.confirmed_production_date?.slice(0, 10) || null
            : existing.confirmedProductionDate,
        confirmed_dispatch_date:
          input.confirmed_dispatch_date !== undefined
            ? input.confirmed_dispatch_date?.slice(0, 10) || null
            : existing.confirmedDispatchDate,
        updated_at: now,
      })
      .eq("organization_id", orgId)
      .eq("id", artworkId);
  } else {
    const nextStatus = input.status || existing.status;
    if (nextStatus === "approved" && !isApprover) {
      throw new ForbiddenError(
        "Only Administrators or Trade Managers can mark an artwork file Approved."
      );
    }

    const lockingApproval = nextStatus === "approved";

    await supabase
      .from("artworks")
      .update({
        status: nextStatus,
        approved_file_locked: lockingApproval ? true : existing.approvedFileLocked,
        approved_by: lockingApproval ? userId : existing.approvedBy,
        approved_at: lockingApproval ? now : existing.approvedAt,
        approval_evidence_notes:
          input.approval_evidence_notes !== undefined
            ? input.approval_evidence_notes?.trim() || null
            : existing.approvalEvidenceNotes,
        confirmed_production_date:
          input.confirmed_production_date !== undefined
            ? input.confirmed_production_date?.slice(0, 10) || null
            : existing.confirmedProductionDate,
        confirmed_dispatch_date:
          input.confirmed_dispatch_date !== undefined
            ? input.confirmed_dispatch_date?.slice(0, 10) || null
            : existing.confirmedDispatchDate,
        updated_at: now,
      })
      .eq("organization_id", orgId)
      .eq("id", artworkId);

    if (lockingApproval) {
      await supabase
        .from("artwork_versions")
        .update({
          is_locked: true,
          status_snapshot: "approved",
        })
        .eq("organization_id", orgId)
        .eq("artwork_id", artworkId)
        .eq("version_number", existing.currentVersion);
    }
  }

  const refreshed = await listArtworks(orgId);
  const updated = refreshed.find((a) => a.id === artworkId);
  if (!updated) throw new Error("Failed to reload updated artwork");
  return updated;
}
