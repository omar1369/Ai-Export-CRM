import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { resolveCourierTrackingInfo } from "@/lib/integrations/courier-tracking";
import { generateGroundedEmailDraftWithGemini } from "@/lib/ai/gemini";
import { getApprovedKnowledgeForAi } from "@/lib/services/knowledge";
import {
  CourierProvider,
  CreateSampleRequestInput,
  RecordSampleFeedbackInput,
  SAMPLE_STATUS_LABELS,
  SampleFeedbackRating,
  SampleStatus,
  UpdateSampleRequestInput,
} from "@/lib/validation/samples";

export interface SampleRequestItemRecord {
  id: string;
  sampleRequestId: string;
  buyerBriefItemId: string | null;
  skuCode: string | null;
  productName: string;
  packSize: string | null;
  quantity: number;
  unit: string;
  batchLotNumber: string | null;
  sortOrder: number;
}

export interface SampleFeedbackRecord {
  id: string;
  sampleRequestId: string;
  sampleRequestItemId: string | null;
  itemName: string | null;
  rating: SampleFeedbackRating;
  score: number | null;
  feedbackNotes: string;
  requestedChanges: string | null;
  recordedBy: string;
  recorderName: string | null;
  recordedAt: string;
}

export interface SampleRequestSummary {
  id: string;
  organizationId: string;
  dealId: string;
  dealName: string | null;
  contactId: string | null;
  referenceCode: string;
  status: SampleStatus;
  statusLabel: string;
  recipientName: string;
  recipientCompany: string | null;
  recipientAddress: string;
  recipientPhone: string | null;
  recipientEmail: string | null;
  requestedDispatchDate: string | null;
  actualDispatchDate: string | null;
  receivedDate: string | null;
  courierProvider: CourierProvider;
  trackingNumber: string | null;
  trackingUrl: string | null;
  ownerUserId: string;
  ownerName: string | null;
  nextAction: string | null;
  nextActionDueAt: string | null;
  notes: string | null;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SampleRequestDetail extends SampleRequestSummary {
  items: SampleRequestItemRecord[];
  feedback: SampleFeedbackRecord[];
}

function normalizeDateOnly(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  return val.trim().slice(0, 10);
}

function normalizeTimestamp(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  const trimmed = val.trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T17:00:00.000Z`)
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function generateSampleReferenceCode(): string {
  const year = new Date().getUTCFullYear();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SMP-${year}-${rand}`;
}

function mapSampleSummary(row: Record<string, unknown>, itemCount = 0): SampleRequestSummary {
  const status = (row.status as SampleStatus) || "requested";
  const deal = row.deals as { id?: string; name?: string } | null | undefined;
  const owner = row.owner as { full_name?: string } | null | undefined;

  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    dealId: String(row.deal_id),
    dealName: deal?.name || null,
    contactId: row.contact_id ? String(row.contact_id) : null,
    referenceCode: String(row.reference_code),
    status,
    statusLabel: SAMPLE_STATUS_LABELS[status] || status,
    recipientName: String(row.recipient_name),
    recipientCompany: row.recipient_company ? String(row.recipient_company) : null,
    recipientAddress: String(row.recipient_address),
    recipientPhone: row.recipient_phone ? String(row.recipient_phone) : null,
    recipientEmail: row.recipient_email ? String(row.recipient_email) : null,
    requestedDispatchDate: row.requested_dispatch_date ? String(row.requested_dispatch_date) : null,
    actualDispatchDate: row.actual_dispatch_date ? String(row.actual_dispatch_date) : null,
    receivedDate: row.received_date ? String(row.received_date) : null,
    courierProvider: (row.courier_provider as CourierProvider) || "manual",
    trackingNumber: row.tracking_number ? String(row.tracking_number) : null,
    trackingUrl: row.tracking_url ? String(row.tracking_url) : null,
    ownerUserId: String(row.owner_user_id),
    ownerName: owner?.full_name || null,
    nextAction: row.next_action ? String(row.next_action) : null,
    nextActionDueAt: row.next_action_due_at ? String(row.next_action_due_at) : null,
    notes: row.notes ? String(row.notes) : null,
    itemCount,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listSampleRequests(
  orgId: string,
  filters: { status?: string; dealId?: string; search?: string } = {}
): Promise<SampleRequestSummary[]> {
  const supabase = await createClient();

  let query = supabase
    .from("sample_requests")
    .select(
      `
      id,
      organization_id,
      deal_id,
      contact_id,
      reference_code,
      status,
      recipient_name,
      recipient_company,
      recipient_address,
      recipient_phone,
      recipient_email,
      requested_dispatch_date,
      actual_dispatch_date,
      received_date,
      courier_provider,
      tracking_number,
      tracking_url,
      owner_user_id,
      next_action,
      next_action_due_at,
      notes,
      created_at,
      updated_at,
      deals (id, name),
      owner:profiles!sample_requests_owner_user_id_fkey (full_name),
      sample_request_items (id)
    `
    )
    .eq("organization_id", orgId);

  if (filters.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.dealId) {
    query = query.eq("deal_id", filters.dealId);
  }
  if (filters.search && filters.search.trim()) {
    const s = filters.search.trim();
    query = query.or(
      `reference_code.ilike.%${s}%,recipient_name.ilike.%${s}%,recipient_company.ilike.%${s}%,tracking_number.ilike.%${s}%`
    );
  }

  query = query.order("updated_at", { ascending: false });

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list sample requests: ${error.message}`);
  }

  return ((data || []) as unknown as Array<Record<string, unknown>>).map((row) => {
    const rawItems = Array.isArray(row.sample_request_items) ? row.sample_request_items : [];
    return mapSampleSummary(row, rawItems.length);
  });
}

export async function getSampleRequestById(
  orgId: string,
  sampleId: string
): Promise<SampleRequestDetail> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("sample_requests")
    .select(
      `
      id,
      organization_id,
      deal_id,
      contact_id,
      reference_code,
      status,
      recipient_name,
      recipient_company,
      recipient_address,
      recipient_phone,
      recipient_email,
      requested_dispatch_date,
      actual_dispatch_date,
      received_date,
      courier_provider,
      tracking_number,
      tracking_url,
      owner_user_id,
      next_action,
      next_action_due_at,
      notes,
      created_at,
      updated_at,
      deals (id, name),
      owner:profiles!sample_requests_owner_user_id_fkey (full_name)
    `
    )
    .eq("organization_id", orgId)
    .eq("id", sampleId)
    .single();

  if (error || !row) {
    throw new Error("Sample request not found or inaccessible.");
  }

  const [{ data: itemsData }, { data: feedbackData }] = await Promise.all([
    supabase
      .from("sample_request_items")
      .select("*")
      .eq("organization_id", orgId)
      .eq("sample_request_id", sampleId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("sample_feedback")
      .select(
        `
        id,
        sample_request_id,
        sample_request_item_id,
        rating,
        score,
        feedback_notes,
        requested_changes,
        recorded_by,
        recorded_at,
        recorder:profiles!sample_feedback_recorded_by_fkey (full_name),
        item:sample_request_items!fk_sample_feedback_item (product_name)
      `
      )
      .eq("organization_id", orgId)
      .eq("sample_request_id", sampleId)
      .order("recorded_at", { ascending: false }),
  ]);

  const items: SampleRequestItemRecord[] = (
    (itemsData || []) as unknown as Array<Record<string, unknown>>
  ).map((it) => ({
    id: String(it.id),
    sampleRequestId: String(it.sample_request_id),
    buyerBriefItemId: it.buyer_brief_item_id ? String(it.buyer_brief_item_id) : null,
    skuCode: it.sku_code ? String(it.sku_code) : null,
    productName: String(it.product_name),
    packSize: it.pack_size ? String(it.pack_size) : null,
    quantity: Number(it.quantity) || 1,
    unit: String(it.unit || "packs"),
    batchLotNumber: it.batch_lot_number ? String(it.batch_lot_number) : null,
    sortOrder: Number(it.sort_order) || 0,
  }));

  const feedback: SampleFeedbackRecord[] = (
    (feedbackData || []) as unknown as Array<Record<string, unknown>>
  ).map((fb) => {
    const recorder = fb.recorder as { full_name?: string } | null | undefined;
    const item = fb.item as { product_name?: string } | null | undefined;
    return {
      id: String(fb.id),
      sampleRequestId: String(fb.sample_request_id),
      sampleRequestItemId: fb.sample_request_item_id ? String(fb.sample_request_item_id) : null,
      itemName: item?.product_name || null,
      rating: (fb.rating as SampleFeedbackRating) || "pending",
      score: fb.score !== null && fb.score !== undefined ? Number(fb.score) : null,
      feedbackNotes: String(fb.feedback_notes),
      requestedChanges: fb.requested_changes ? String(fb.requested_changes) : null,
      recordedBy: String(fb.recorded_by),
      recorderName: recorder?.full_name || null,
      recordedAt: String(fb.recorded_at),
    };
  });

  const summary = mapSampleSummary(row as unknown as Record<string, unknown>, items.length);
  return {
    ...summary,
    items,
    feedback,
  };
}

export async function createSampleRequest(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: CreateSampleRequestInput
): Promise<SampleRequestDetail> {
  const supabase = await createClient();

  const { data: deal, error: dealErr } = await supabase
    .from("deals")
    .select("id, owner_user_id, created_by")
    .eq("organization_id", orgId)
    .eq("id", input.deal_id)
    .single();

  if (dealErr || !deal) {
    throw new Error("Opportunity deal not found in this organization.");
  }

  const isApprover = callerRole === "admin" || callerRole === "manager";
  const isOwner = deal.owner_user_id === userId || deal.created_by === userId;
  if (!isApprover && !isOwner) {
    throw new ForbiddenError("You can only create sample requests for opportunities you own.");
  }

  const provider = (input.courier_provider || "dhl") as CourierProvider;
  const tracking = resolveCourierTrackingInfo({
    provider,
    trackingNumber: input.tracking_number,
    explicitUrl: input.tracking_url,
  });

  const referenceCode = generateSampleReferenceCode();
  const now = new Date().toISOString();

  const { data: created, error: createErr } = await supabase
    .from("sample_requests")
    .insert({
      organization_id: orgId,
      deal_id: input.deal_id,
      contact_id: input.contact_id || null,
      reference_code: referenceCode,
      status: "requested",
      recipient_name: input.recipient_name.trim(),
      recipient_company: input.recipient_company?.trim() || null,
      recipient_address: input.recipient_address.trim(),
      recipient_phone: input.recipient_phone?.trim() || null,
      recipient_email: input.recipient_email?.trim() || null,
      requested_dispatch_date: normalizeDateOnly(input.requested_dispatch_date),
      courier_provider: tracking.provider,
      tracking_number: tracking.trackingNumber,
      tracking_url: tracking.trackingUrl,
      owner_user_id: deal.owner_user_id || userId,
      next_action: input.next_action?.trim() || "Prepare sample cartons & confirm dispatch date",
      next_action_due_at: normalizeTimestamp(input.next_action_due_at),
      notes: input.notes?.trim() || null,
      created_by: userId,
      updated_at: now,
    })
    .select("id")
    .single();

  if (createErr || !created) {
    throw new Error(`Failed to create sample request: ${createErr?.message || "Unknown error"}`);
  }

  const itemRows = input.items.map((item, idx) => ({
    organization_id: orgId,
    sample_request_id: created.id,
    buyer_brief_item_id: item.buyer_brief_item_id || null,
    sku_code: item.sku_code?.trim() || null,
    product_name: item.product_name.trim(),
    pack_size: item.pack_size?.trim() || null,
    quantity: Number(item.quantity) || 1,
    unit: (item.unit || "packs").trim(),
    batch_lot_number: item.batch_lot_number?.trim() || null,
    sort_order: idx,
  }));

  const { error: itemsErr } = await supabase.from("sample_request_items").insert(itemRows);
  if (itemsErr) {
    throw new Error(`Failed to save sample product items: ${itemsErr.message}`);
  }

  return getSampleRequestById(orgId, created.id);
}

export async function updateSampleRequest(
  orgId: string,
  userId: string,
  callerRole: Role,
  sampleId: string,
  input: UpdateSampleRequestInput
): Promise<SampleRequestDetail> {
  const existing = await getSampleRequestById(orgId, sampleId);
  const isApprover = callerRole === "admin" || callerRole === "manager";
  if (!isApprover && existing.ownerUserId !== userId) {
    throw new ForbiddenError("Only the sample owner, Manager, or Admin can modify this sample.");
  }

  const provider = (input.courier_provider || existing.courierProvider) as CourierProvider;
  const trackingNumber =
    input.tracking_number !== undefined ? input.tracking_number : existing.trackingNumber;
  const explicitUrl = input.tracking_url !== undefined ? input.tracking_url : existing.trackingUrl;
  const resolvedTracking = resolveCourierTrackingInfo({
    provider,
    trackingNumber,
    explicitUrl:
      input.tracking_number !== undefined && input.tracking_url === undefined ? null : explicitUrl,
  });

  const supabase = await createClient();
  const { error } = await supabase
    .from("sample_requests")
    .update({
      status: input.status || existing.status,
      recipient_name:
        input.recipient_name !== undefined ? input.recipient_name.trim() : existing.recipientName,
      recipient_company:
        input.recipient_company !== undefined
          ? input.recipient_company?.trim() || null
          : existing.recipientCompany,
      recipient_address:
        input.recipient_address !== undefined
          ? input.recipient_address.trim()
          : existing.recipientAddress,
      recipient_phone:
        input.recipient_phone !== undefined
          ? input.recipient_phone?.trim() || null
          : existing.recipientPhone,
      recipient_email:
        input.recipient_email !== undefined
          ? input.recipient_email?.trim() || null
          : existing.recipientEmail,
      requested_dispatch_date:
        input.requested_dispatch_date !== undefined
          ? normalizeDateOnly(input.requested_dispatch_date)
          : existing.requestedDispatchDate,
      actual_dispatch_date:
        input.actual_dispatch_date !== undefined
          ? normalizeDateOnly(input.actual_dispatch_date)
          : existing.actualDispatchDate,
      received_date:
        input.received_date !== undefined
          ? normalizeDateOnly(input.received_date)
          : existing.receivedDate,
      courier_provider: resolvedTracking.provider,
      tracking_number: resolvedTracking.trackingNumber,
      tracking_url: resolvedTracking.trackingUrl,
      next_action:
        input.next_action !== undefined ? input.next_action?.trim() || null : existing.nextAction,
      next_action_due_at:
        input.next_action_due_at !== undefined
          ? normalizeTimestamp(input.next_action_due_at)
          : existing.nextActionDueAt,
      notes: input.notes !== undefined ? input.notes?.trim() || null : existing.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", sampleId);

  if (error) {
    throw new Error(`Failed to update sample request: ${error.message}`);
  }

  return getSampleRequestById(orgId, sampleId);
}

export async function recordSampleFeedback(
  orgId: string,
  userId: string,
  callerRole: Role,
  sampleId: string,
  input: RecordSampleFeedbackInput
): Promise<SampleRequestDetail> {
  const existing = await getSampleRequestById(orgId, sampleId);
  const isApprover = callerRole === "admin" || callerRole === "manager";
  if (!isApprover && existing.ownerUserId !== userId) {
    throw new ForbiddenError("Only the sample owner, Manager, or Admin can record buyer feedback.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("sample_feedback").insert({
    organization_id: orgId,
    sample_request_id: sampleId,
    sample_request_item_id: input.sample_request_item_id || null,
    rating: input.rating || "pending",
    score: input.score ?? null,
    feedback_notes: input.feedback_notes.trim(),
    requested_changes: input.requested_changes?.trim() || null,
    recorded_by: userId,
  });

  if (error) {
    throw new Error(`Failed to record sample feedback: ${error.message}`);
  }

  if (input.next_status) {
    await supabase
      .from("sample_requests")
      .update({
        status: input.next_status,
        updated_at: new Date().toISOString(),
      })
      .eq("organization_id", orgId)
      .eq("id", sampleId);
  }

  return getSampleRequestById(orgId, sampleId);
}

/**
 * Prepares an AI follow-up draft grounded strictly in sample shipment details
 * and recorded buyer feedback. Requires human review/confirmation in Email/WhatsApp Drafts.
 */
export async function prepareSampleFollowupDraft(
  orgId: string,
  userId: string,
  callerRole: Role,
  sampleId: string
): Promise<{ draftId: string }> {
  const sample = await getSampleRequestById(orgId, sampleId);
  const isApprover = callerRole === "admin" || callerRole === "manager";
  if (!isApprover && sample.ownerUserId !== userId) {
    throw new ForbiddenError("You can only prepare follow-up drafts for your own samples.");
  }

  let approvedKnowledge = [] as Awaited<ReturnType<typeof getApprovedKnowledgeForAi>>;
  try {
    approvedKnowledge = await getApprovedKnowledgeForAi(orgId);
  } catch {
    approvedKnowledge = [];
  }

  const itemsSummary = sample.items
    .map(
      (i) =>
        `- ${i.productName}${i.packSize ? ` (${i.packSize})` : ""}: ${i.quantity} ${i.unit}${
          i.batchLotNumber ? ` [Lot: ${i.batchLotNumber}]` : ""
        }`
    )
    .join("\n");

  const feedbackSummary =
    sample.feedback.length > 0
      ? sample.feedback
          .map(
            (f) =>
              `- ${f.itemName || "Overall Sample"}: ${f.rating.toUpperCase()} — ${f.feedbackNotes}${
                f.requestedChanges ? ` (Changes requested: ${f.requestedChanges})` : ""
              }`
          )
          .join("\n")
      : "No formal buyer feedback recorded yet; following up on evaluation progress.";

  const recipientEmail = sample.recipientEmail ? sample.recipientEmail.trim() : "";
  if (!recipientEmail || !recipientEmail.includes("@")) {
    throw new Error(
      "The sample recipient contact does not have a valid email address. Add an email address before drafting a follow-up."
    );
  }
  let subject = `Sample Follow-up (${sample.referenceCode}) — ${sample.recipientCompany || sample.recipientName}`;
  let fullBody = `Dear ${sample.recipientName},\n\nFollowing up regarding sample dispatch ${sample.referenceCode}${
    sample.trackingNumber ? ` (${sample.courierProvider.toUpperCase()} #${sample.trackingNumber})` : ""
  }.\n\nSamples Included:\n${itemsSummary}\n\nEvaluation Status & Notes:\n${feedbackSummary}\n\nNext Steps for Your Commercial Review:\n- [Confirm Sample Evaluation Feedback / Approval]\n- [Confirm Initial Container Qty & Delivery Port for Formal Quotation]\n\nBest regards,\nExport Sales Team`;
  let whatsappBody = `Hello ${sample.recipientName},\nChecking in on sample dispatch *${sample.referenceCode}*${
    sample.trackingNumber ? ` (Tracking: ${sample.trackingNumber})` : ""
  }.\n\nCould you share your product evaluation notes so we can prepare [Formal Quotation / Next Sample Adjustments]?\n\nBest regards,\nExport Sales Team`;
  let placeholders = [
    "[Confirm Sample Evaluation Feedback / Approval]",
    "[Confirm Initial Container Qty & Delivery Port for Formal Quotation]",
  ];

  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      const prompt = `Draft a B2B sample follow-up email and concise whatsapp_message grounded strictly in these verified sample dispatch facts:
<sample_facts>
Reference: ${sample.referenceCode}
Status: ${sample.statusLabel}
Recipient: ${sample.recipientName} (${sample.recipientCompany || "Buyer"})
Courier / Tracking: ${sample.courierProvider.toUpperCase()} ${sample.trackingNumber || "Manual"}
Actual Dispatch Date: ${sample.actualDispatchDate || "Pending"}
Sample Products:
${itemsSummary}
Recorded Buyer Feedback:
${feedbackSummary}
</sample_facts>

<approved_company_knowledge>
${approvedKnowledge.map((k) => `- [v${k.version}] ${k.title}: ${k.content}`).join("\n") || "None"}
</approved_company_knowledge>

Use [Placeholder] brackets for any missing pricing, commercial terms, or unconfirmed dates. Never invent prices or promises.`;

      const generated = await generateGroundedEmailDraftWithGemini(prompt);
      if (generated) {
        subject = generated.subject;
        fullBody = `${generated.greeting}\n\n${generated.body}\n\n${generated.closing}`;
        if (generated.whatsapp_message?.trim()) {
          whatsappBody = generated.whatsapp_message.trim();
        }
        placeholders = generated.anti_hallucination_placeholders;
      }
    } catch {
      // Safe deterministic grounded template above remains intact
    }
  }

  const supabase = await createClient();
  const { data: draftRecord, error } = await supabase
    .from("email_drafts")
    .insert({
      organization_id: orgId,
      created_by: userId,
      owner_user_id: userId,
      contact_id: sample.contactId,
      deal_id: sample.dealId,
      channel: "email",
      recipient_email: recipientEmail,
      recipient_name: sample.recipientName,
      recipient_phone: sample.recipientPhone,
      subject,
      body: fullBody,
      whatsapp_body: whatsappBody,
      status: "ready",
      version: 1,
      ai_generated: true,
      anti_hallucination_placeholders: placeholders,
      referenced_knowledge_items: approvedKnowledge.map((k) => ({
        id: k.id,
        title: k.title,
        category: k.category,
        version: k.version,
        skuCode: k.skuCode,
      })),
    })
    .select("id")
    .single();

  if (error || !draftRecord) {
    throw new Error(`Failed to prepare sample follow-up draft: ${error?.message || "Unknown error"}`);
  }

  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftRecord.id,
    event_type: "created",
    actor_id: userId,
    notes: `Follow-up draft prepared from Sample ${sample.referenceCode} for human confirmation.`,
  });

  return { draftId: draftRecord.id };
}
