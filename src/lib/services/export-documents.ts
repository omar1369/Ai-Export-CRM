import { createClient } from "@/lib/supabase/server";
import {
  EXPORT_DOC_ALLOWED_MIME_TYPES,
  EXPORT_DOCUMENT_LABELS,
  ExportDocumentStatus,
  ExportDocumentType,
  MAX_EXPORT_DOC_BYTES,
  evaluateDocumentConsistency,
  validateExportDocSignature,
} from "@/lib/validation/export-documents";

export interface OrderDocumentRecord {
  id: string;
  organizationId: string;
  orderId: string;
  shipmentId: string | null;
  documentType: ExportDocumentType;
  documentTypeLabel: string;
  title: string;
  status: ExportDocumentStatus;
  documentNumber: string | null;
  issuedDate: string | null;
  declaredBuyerName: string | null;
  declaredTotalQty: number | null;
  declaredWeightKg: number | null;
  storagePath: string | null;
  originalFilename: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  notes: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  warnings: string[];
  createdAt: string;
  updatedAt: string;
}

function mapDocRow(
  row: Record<string, unknown>,
  orderBuyerName: string | null,
  orderTotalQty: number
): OrderDocumentRecord {
  const docType = (row.document_type as ExportDocumentType) || "other";
  const declaredBuyerName = row.declared_buyer_name ? String(row.declared_buyer_name) : null;
  const declaredTotalQty =
    row.declared_total_qty !== null && row.declared_total_qty !== undefined
      ? Number(row.declared_total_qty)
      : null;
  const documentNumber = row.document_number ? String(row.document_number) : null;
  const storagePath = row.storage_path ? String(row.storage_path) : null;

  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    orderId: String(row.order_id),
    shipmentId: row.shipment_id ? String(row.shipment_id) : null,
    documentType: docType,
    documentTypeLabel: EXPORT_DOCUMENT_LABELS[docType] || docType,
    title: String(row.title),
    status: (row.status as ExportDocumentStatus) || "draft",
    documentNumber,
    issuedDate: row.issued_date ? String(row.issued_date).slice(0, 10) : null,
    declaredBuyerName,
    declaredTotalQty,
    declaredWeightKg:
      row.declared_weight_kg !== null && row.declared_weight_kg !== undefined
        ? Number(row.declared_weight_kg)
        : null,
    storagePath,
    originalFilename: row.original_filename ? String(row.original_filename) : null,
    mimeType: row.mime_type ? String(row.mime_type) : null,
    sizeBytes:
      row.size_bytes !== null && row.size_bytes !== undefined
        ? Number(row.size_bytes)
        : null,
    notes: row.notes ? String(row.notes) : null,
    verifiedBy: row.verified_by ? String(row.verified_by) : null,
    verifiedAt: row.verified_at ? String(row.verified_at) : null,
    warnings: evaluateDocumentConsistency({
      orderBuyerName,
      orderTotalQty,
      declaredBuyerName,
      declaredTotalQty,
      documentNumber,
      hasFile: Boolean(storagePath),
    }),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function getOrderContextForDocs(orgId: string, orderId: string) {
  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, deals(external_companies(name)), contacts(full_name)")
    .eq("organization_id", orgId)
    .eq("id", orderId)
    .single();

  if (error || !order) {
    throw new Error("Order not found or inaccessible.");
  }

  const { data: lines } = await supabase
    .from("order_line_items")
    .select("ordered_qty")
    .eq("organization_id", orgId)
    .eq("order_id", orderId);

  const deal = order.deals as { external_companies?: { name?: string } | null } | null;
  const contact = order.contacts as { full_name?: string } | null;
  const buyerName = deal?.external_companies?.name || contact?.full_name || null;
  const totalQty = (lines || []).reduce(
    (sum, l) => sum + (Number((l as { ordered_qty?: number }).ordered_qty) || 0),
    0
  );

  return { buyerName, totalQty };
}

export async function listOrderDocuments(
  orgId: string,
  orderId: string
): Promise<OrderDocumentRecord[]> {
  const ctx = await getOrderContextForDocs(orgId, orderId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("order_documents")
    .select("*")
    .eq("organization_id", orgId)
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load export documents: ${error.message}`);
  }

  return ((data || []) as unknown as Array<Record<string, unknown>>).map((row) =>
    mapDocRow(row, ctx.buyerName, ctx.totalQty)
  );
}

export async function createOrderDocument(
  orgId: string,
  userId: string,
  orderId: string,
  input: {
    document_type: ExportDocumentType;
    title: string;
    shipment_id?: string | null;
    status?: ExportDocumentStatus;
    document_number?: string | null;
    issued_date?: string | null;
    declared_buyer_name?: string | null;
    declared_total_qty?: number | null;
    declared_weight_kg?: number | null;
    notes?: string | null;
  },
  file?: { buffer: Uint8Array; filename: string; mimeType: string } | null
): Promise<OrderDocumentRecord> {
  const ctx = await getOrderContextForDocs(orgId, orderId);
  const supabase = await createClient();

  let storagePath: string | null = null;
  let originalFilename: string | null = null;
  let mimeType: string | null = null;
  let sizeBytes: number | null = null;

  if (file) {
    if (file.buffer.length > MAX_EXPORT_DOC_BYTES) {
      throw new Error("File exceeds maximum allowed size of 20MB.");
    }
    if (
      !(EXPORT_DOC_ALLOWED_MIME_TYPES as readonly string[]).includes(file.mimeType)
    ) {
      throw new Error("Unsupported file type. Upload PDF, PNG, JPEG, or WebP.");
    }
    if (!validateExportDocSignature(file.buffer, file.mimeType)) {
      throw new Error("File signature does not match its declared MIME type.");
    }

    const ext =
      file.mimeType === "application/pdf"
        ? "pdf"
        : file.mimeType === "image/png"
          ? "png"
          : file.mimeType === "image/webp"
            ? "webp"
            : "jpg";
    storagePath = `${orgId}/${orderId}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("export-documents")
      .upload(storagePath, file.buffer, {
        contentType: file.mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Failed to upload export document to storage: ${uploadError.message}`);
    }

    originalFilename = file.filename;
    mimeType = file.mimeType;
    sizeBytes = file.buffer.length;
  }

  const { data, error } = await supabase
    .from("order_documents")
    .insert({
      organization_id: orgId,
      order_id: orderId,
      shipment_id: input.shipment_id || null,
      document_type: input.document_type,
      title: input.title.trim(),
      status: input.status || (storagePath ? "issued" : "draft"),
      document_number: input.document_number?.trim() || null,
      issued_date: input.issued_date ? input.issued_date.slice(0, 10) : null,
      declared_buyer_name: input.declared_buyer_name?.trim() || null,
      declared_total_qty: input.declared_total_qty ?? null,
      declared_weight_kg: input.declared_weight_kg ?? null,
      storage_path: storagePath,
      original_filename: originalFilename,
      mime_type: mimeType,
      size_bytes: sizeBytes,
      notes: input.notes?.trim() || null,
      uploaded_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to save export document record: ${error?.message || "Unknown error"}`);
  }

  return mapDocRow(data as unknown as Record<string, unknown>, ctx.buyerName, ctx.totalQty);
}

export async function updateOrderDocument(
  orgId: string,
  userId: string,
  orderId: string,
  docId: string,
  input: {
    status?: ExportDocumentStatus;
    document_number?: string | null;
    issued_date?: string | null;
    declared_buyer_name?: string | null;
    declared_total_qty?: number | null;
    declared_weight_kg?: number | null;
    notes?: string | null;
    verify?: boolean;
  }
): Promise<OrderDocumentRecord> {
  const ctx = await getOrderContextForDocs(orgId, orderId);
  const supabase = await createClient();
  const now = new Date().toISOString();

  const updates: Record<string, unknown> = { updated_at: now };
  if (input.status !== undefined) updates.status = input.status;
  if (input.document_number !== undefined)
    updates.document_number = input.document_number?.trim() || null;
  if (input.issued_date !== undefined)
    updates.issued_date = input.issued_date ? input.issued_date.slice(0, 10) : null;
  if (input.declared_buyer_name !== undefined)
    updates.declared_buyer_name = input.declared_buyer_name?.trim() || null;
  if (input.declared_total_qty !== undefined)
    updates.declared_total_qty = input.declared_total_qty;
  if (input.declared_weight_kg !== undefined)
    updates.declared_weight_kg = input.declared_weight_kg;
  if (input.notes !== undefined) updates.notes = input.notes?.trim() || null;

  if (input.verify) {
    updates.status = "verified";
    updates.verified_by = userId;
    updates.verified_at = now;
  }

  const { data, error } = await supabase
    .from("order_documents")
    .update(updates)
    .eq("organization_id", orgId)
    .eq("order_id", orderId)
    .eq("id", docId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to update export document: ${error?.message || "Not found"}`);
  }

  return mapDocRow(data as unknown as Record<string, unknown>, ctx.buyerName, ctx.totalQty);
}

export async function getOrderDocumentSignedUrl(
  orgId: string,
  orderId: string,
  docId: string
): Promise<string> {
  const supabase = await createClient();
  const { data: doc, error } = await supabase
    .from("order_documents")
    .select("storage_path")
    .eq("organization_id", orgId)
    .eq("order_id", orderId)
    .eq("id", docId)
    .single();

  if (error || !doc?.storage_path) {
    throw new Error("Document file not found.");
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from("export-documents")
    .createSignedUrl(String(doc.storage_path), 300);

  if (signErr || !signed?.signedUrl) {
    throw new Error(`Failed to create preview link: ${signErr?.message || "Unavailable"}`);
  }
  return signed.signedUrl;
}

export async function deleteOrderDocument(
  orgId: string,
  orderId: string,
  docId: string
): Promise<void> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("order_documents")
    .select("storage_path")
    .eq("organization_id", orgId)
    .eq("order_id", orderId)
    .eq("id", docId)
    .maybeSingle();

  const { error } = await supabase
    .from("order_documents")
    .delete()
    .eq("organization_id", orgId)
    .eq("order_id", orderId)
    .eq("id", docId);

  if (error) {
    throw new Error(`Failed to delete export document: ${error.message}`);
  }

  if (existing?.storage_path) {
    await supabase.storage
      .from("export-documents")
      .remove([String(existing.storage_path)]);
  }
}
