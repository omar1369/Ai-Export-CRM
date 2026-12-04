import crypto from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Role, ForbiddenError, canEditContact } from "@/lib/auth/authorization";
import { encryptOAuthToken, decryptOAuthToken } from "@/lib/integrations/token-crypto";
import {
  CampaignStatus,
  ConsentSource,
  ConsentStatus,
} from "@/lib/validation/outreach";

export class ConsentBlockedError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = "ConsentBlockedError";
  }
}

export interface ContactConsentSummary {
  contactId: string;
  fullName: string;
  email: string | null;
  companyName: string | null;
  countryCode: string | null;
  assignedTo: string | null;
  consentRecordId: string | null;
  status: ConsentStatus;
  consentSource: ConsentSource | null;
  evidenceNotes: string | null;
  consentedAt: string | null;
  revokedAt: string | null;
  revokedReason: string | null;
  updatedAt: string | null;
}

export interface OutreachStepRecord {
  id: string;
  campaignId: string;
  stepOrder: number;
  delayDays: number;
  channel: "email" | "whatsapp_draft";
  subjectTemplate: string;
  bodyTemplate: string;
  knowledgeItemId: string | null;
}

export interface OutreachEnrollmentRecord {
  id: string;
  campaignId: string;
  contactId: string;
  contactName: string;
  contactEmail: string | null;
  companyName: string | null;
  countryCode: string | null;
  liveConsentStatus: ConsentStatus;
  status:
    | "enrolled"
    | "blocked_no_consent"
    | "paused_unsubscribed"
    | "paused_manual"
    | "completed";
  currentStepOrder: number;
  lastDispatchedAt: string | null;
  blockedReason: string | null;
}

export interface OutreachCampaignRecord {
  id: string;
  organizationId: string;
  name: string;
  objective: string | null;
  targetCountryCode: string | null;
  targetHsCode: string | null;
  status: CampaignStatus;
  requireExplicitConsent: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  steps: OutreachStepRecord[];
  enrollmentCounts: {
    enrolled: number;
    blockedNoConsent: number;
    pausedUnsubscribed: number;
    completed: number;
  };
}

export interface OutreachCampaignDetail extends OutreachCampaignRecord {
  enrollments: OutreachEnrollmentRecord[];
}

export interface PublicUnsubscribeInfo {
  organizationName: string;
  contactDisplayName: string;
  status: ConsentStatus;
  revokedAt: string | null;
}

/**
 * Deterministic SHA-256 hash of a public unsubscribe token.
 */
export function hashUnsubscribeToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim(), "utf8").digest("hex");
}

/**
 * Strict GDPR / Anti-Spam Consent Gate:
 * Outreach steps may ONLY proceed when live consent status is explicitly `'opted_in'`.
 */
export function evaluateConsentGate(consentStatus?: ConsentStatus | null): {
  allowed: boolean;
  enrollmentStatus: "enrolled" | "blocked_no_consent" | "paused_unsubscribed";
  reason: string | null;
} {
  if (consentStatus === "opted_in") {
    return {
      allowed: true,
      enrollmentStatus: "enrolled",
      reason: null,
    };
  }
  if (consentStatus === "opted_out") {
    return {
      allowed: false,
      enrollmentStatus: "paused_unsubscribed",
      reason: "Blocked: Buyer has unsubscribed / opted out.",
    };
  }
  return {
    allowed: false,
    enrollmentStatus: "blocked_no_consent",
    reason:
      "Blocked: Explicit opt-in consent record is required before initiating outreach.",
  };
}

/**
 * Safe placeholder substitution without code evaluation or HTML injection.
 */
export function renderOutreachTemplate(
  template: string,
  variables: {
    fullName: string;
    companyName?: string | null;
    countryCode?: string | null;
    hsCode?: string | null;
  }
): string {
  return template
    .replace(/\{\{\s*contact_name\s*\}\}/gi, variables.fullName || "Partner")
    .replace(
      /\{\{\s*company_name\s*\}\}/gi,
      variables.companyName?.trim() || "your company"
    )
    .replace(/\{\{\s*country\s*\}\}/gi, variables.countryCode?.trim() || "")
    .replace(/\{\{\s*hs_code\s*\}\}/gi, variables.hsCode?.trim() || "");
}

/**
 * Guarantees every outreach draft includes a working one-click opt-out footer.
 */
export function appendUnsubscribeFooter(
  body: string,
  unsubscribeUrl: string,
  channel: "email" | "whatsapp_draft"
): string {
  const cleanBody = body.trim();
  if (cleanBody.includes(unsubscribeUrl)) {
    return cleanBody;
  }
  if (channel === "whatsapp_draft") {
    return `${cleanBody}\n\nTo opt out of further trade updates, open: ${unsubscribeUrl}`;
  }
  return `${cleanBody}\n\n---\nIf you prefer not to receive future product or trade updates from us, click here to unsubscribe immediately:\n${unsubscribeUrl}`;
}

export async function listContactConsents(
  organizationId: string
): Promise<ContactConsentSummary[]> {
  const supabase = await createClient();

  const [{ data: contacts, error: cErr }, { data: consents, error: crErr }] =
    await Promise.all([
      supabase
        .from("contacts")
        .select(
          "id, full_name, email, country_code, assigned_to, external_companies(name)"
        )
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("consent_records")
        .select(
          "id, contact_id, status, consent_source, evidence_notes, consented_at, revoked_at, revoked_reason, updated_at"
        )
        .eq("organization_id", organizationId),
    ]);

  if (cErr) throw new Error(`Failed to fetch contacts: ${cErr.message}`);
  if (crErr) throw new Error(`Failed to fetch consent records: ${crErr.message}`);

  const consentByContact = new Map<string, Record<string, unknown>>();
  for (const row of (consents || []) as Array<Record<string, unknown>>) {
    consentByContact.set(String(row.contact_id), row);
  }

  return ((contacts || []) as Array<Record<string, unknown>>).map((c) => {
    const cid = String(c.id);
    const cr = consentByContact.get(cid);
    const companyRel = Array.isArray(c.external_companies)
      ? (c.external_companies[0] as Record<string, unknown> | undefined)
      : (c.external_companies as Record<string, unknown> | null);

    return {
      contactId: cid,
      fullName: String(c.full_name),
      email: c.email ? String(c.email) : null,
      companyName: companyRel?.name ? String(companyRel.name) : null,
      countryCode: c.country_code ? String(c.country_code) : null,
      assignedTo: c.assigned_to ? String(c.assigned_to) : null,
      consentRecordId: cr?.id ? String(cr.id) : null,
      status: (cr?.status as ConsentStatus) || "pending",
      consentSource: (cr?.consent_source as ConsentSource) || null,
      evidenceNotes: cr?.evidence_notes ? String(cr.evidence_notes) : null,
      consentedAt: cr?.consented_at ? String(cr.consented_at) : null,
      revokedAt: cr?.revoked_at ? String(cr.revoked_at) : null,
      revokedReason: cr?.revoked_reason ? String(cr.revoked_reason) : null,
      updatedAt: cr?.updated_at ? String(cr.updated_at) : null,
    };
  });
}

export async function upsertConsentRecord(params: {
  organizationId: string;
  actorId: string;
  actorRole: Role;
  contactId: string;
  status: ConsentStatus;
  consentSource: ConsentSource;
  evidenceNotes?: string | null;
  revokedReason?: string | null;
}): Promise<{ id: string; status: ConsentStatus }> {
  const supabase = await createClient();

  const { data: contact, error: cErr } = await supabase
    .from("contacts")
    .select("id, assigned_to")
    .eq("organization_id", params.organizationId)
    .eq("id", params.contactId)
    .single();

  if (cErr || !contact) {
    throw new Error("Contact not found in this organization.");
  }

  // Recording opt-out is allowed by any active workspace member to enforce buyer wishes immediately;
  // granting/editing opt-in requires Option B contact edit authorization.
  if (
    params.status !== "opted_out" &&
    !canEditContact({
      assignedToUserId: contact.assigned_to ? String(contact.assigned_to) : null,
      callerUserId: params.actorId,
      callerRole: params.actorRole,
    })
  ) {
    throw new ForbiddenError(
      "You do not have permission to update opt-in consent for a contact assigned to another rep."
    );
  }

  const { data: existing } = await supabase
    .from("consent_records")
    .select("id, status, unsubscribe_token_hash, encrypted_unsubscribe_token")
    .eq("organization_id", params.organizationId)
    .eq("contact_id", params.contactId)
    .maybeSingle();

  let tokenHash = existing?.unsubscribe_token_hash
    ? String(existing.unsubscribe_token_hash)
    : null;
  let encryptedToken = existing?.encrypted_unsubscribe_token
    ? String(existing.encrypted_unsubscribe_token)
    : null;

  if (!tokenHash || !encryptedToken) {
    const rawToken = crypto.randomBytes(24).toString("base64url");
    tokenHash = hashUnsubscribeToken(rawToken);
    encryptedToken = encryptOAuthToken(rawToken);
  }

  const nowIso = new Date().toISOString();
  const effectiveSource: ConsentSource =
    params.status === "opted_out" ? "buyer_unsubscribed" : params.consentSource;

  let recordId: string;
  if (existing?.id) {
    const { error: uErr } = await supabase
      .from("consent_records")
      .update({
        status: params.status,
        consent_source: effectiveSource,
        evidence_notes: params.evidenceNotes?.trim() || null,
        unsubscribe_token_hash: tokenHash,
        encrypted_unsubscribe_token: encryptedToken,
        consented_at: params.status === "opted_in" ? nowIso : null,
        revoked_at: params.status === "opted_out" ? nowIso : null,
        revoked_reason:
          params.status === "opted_out" ? params.revokedReason?.trim() || null : null,
        recorded_by: params.actorId,
      })
      .eq("organization_id", params.organizationId)
      .eq("id", existing.id);

    if (uErr) throw new Error(`Failed to update consent record: ${uErr.message}`);
    recordId = String(existing.id);
  } else {
    const { data: inserted, error: iErr } = await supabase
      .from("consent_records")
      .insert({
        organization_id: params.organizationId,
        contact_id: params.contactId,
        status: params.status,
        consent_source: effectiveSource,
        evidence_notes: params.evidenceNotes?.trim() || null,
        unsubscribe_token_hash: tokenHash,
        encrypted_unsubscribe_token: encryptedToken,
        consented_at: params.status === "opted_in" ? nowIso : null,
        revoked_at: params.status === "opted_out" ? nowIso : null,
        revoked_reason:
          params.status === "opted_out" ? params.revokedReason?.trim() || null : null,
        recorded_by: params.actorId,
      })
      .select("id")
      .single();

    if (iErr || !inserted) {
      throw new Error(`Failed to create consent record: ${iErr?.message}`);
    }
    recordId = String(inserted.id);
  }

  const eventType = !existing
    ? "granted"
    : params.status === "opted_out"
      ? "revoked_by_staff"
      : "updated";

  await supabase.from("consent_audit_events").insert({
    organization_id: params.organizationId,
    consent_record_id: recordId,
    contact_id: params.contactId,
    event_type: eventType,
    previous_status: existing?.status ? String(existing.status) : null,
    new_status: params.status,
    source_detail: effectiveSource,
    actor_id: params.actorId,
  });

  if (params.status === "opted_out") {
    await supabase
      .from("outreach_enrollments")
      .update({
        status: "paused_unsubscribed",
        blocked_reason: "Paused automatically: contact opted out.",
      })
      .eq("organization_id", params.organizationId)
      .eq("contact_id", params.contactId)
      .eq("status", "enrolled");
  }

  return { id: recordId, status: params.status };
}

export async function listOutreachCampaigns(
  organizationId: string
): Promise<OutreachCampaignRecord[]> {
  const supabase = await createClient();

  const [{ data: campaigns, error: cErr }, { data: steps }, { data: enrollments }] =
    await Promise.all([
      supabase
        .from("outreach_campaigns")
        .select("*")
        .eq("organization_id", organizationId)
        .neq("status", "archived")
        .order("created_at", { ascending: false }),
      supabase
        .from("outreach_sequence_steps")
        .select("*")
        .eq("organization_id", organizationId)
        .order("step_order", { ascending: true }),
      supabase
        .from("outreach_enrollments")
        .select("campaign_id, status")
        .eq("organization_id", organizationId),
    ]);

  if (cErr) throw new Error(`Failed to fetch outreach campaigns: ${cErr.message}`);

  const stepsByCampaign = new Map<string, OutreachStepRecord[]>();
  for (const s of (steps || []) as Array<Record<string, unknown>>) {
    const cid = String(s.campaign_id);
    const list = stepsByCampaign.get(cid) || [];
    list.push({
      id: String(s.id),
      campaignId: cid,
      stepOrder: Number(s.step_order),
      delayDays: Number(s.delay_days),
      channel: (s.channel as "email" | "whatsapp_draft") || "email",
      subjectTemplate: String(s.subject_template),
      bodyTemplate: String(s.body_template),
      knowledgeItemId: s.knowledge_item_id ? String(s.knowledge_item_id) : null,
    });
    stepsByCampaign.set(cid, list);
  }

  const countsByCampaign = new Map<
    string,
    { enrolled: number; blockedNoConsent: number; pausedUnsubscribed: number; completed: number }
  >();
  for (const e of (enrollments || []) as Array<Record<string, unknown>>) {
    const cid = String(e.campaign_id);
    const cur = countsByCampaign.get(cid) || {
      enrolled: 0,
      blockedNoConsent: 0,
      pausedUnsubscribed: 0,
      completed: 0,
    };
    const st = String(e.status);
    if (st === "enrolled") cur.enrolled += 1;
    else if (st === "blocked_no_consent") cur.blockedNoConsent += 1;
    else if (st === "paused_unsubscribed") cur.pausedUnsubscribed += 1;
    else if (st === "completed") cur.completed += 1;
    countsByCampaign.set(cid, cur);
  }

  return ((campaigns || []) as Array<Record<string, unknown>>).map((c) => {
    const id = String(c.id);
    return {
      id,
      organizationId: String(c.organization_id),
      name: String(c.name),
      objective: c.objective ? String(c.objective) : null,
      targetCountryCode: c.target_country_code ? String(c.target_country_code) : null,
      targetHsCode: c.target_hs_code ? String(c.target_hs_code) : null,
      status: (c.status as CampaignStatus) || "draft",
      requireExplicitConsent: Boolean(c.require_explicit_consent),
      ownerId: String(c.owner_id),
      createdAt: String(c.created_at),
      updatedAt: String(c.updated_at),
      steps: stepsByCampaign.get(id) || [],
      enrollmentCounts: countsByCampaign.get(id) || {
        enrolled: 0,
        blockedNoConsent: 0,
        pausedUnsubscribed: 0,
        completed: 0,
      },
    };
  });
}

export async function getOutreachCampaignDetail(
  organizationId: string,
  campaignId: string
): Promise<OutreachCampaignDetail | null> {
  const supabase = await createClient();

  const { data: c, error: cErr } = await supabase
    .from("outreach_campaigns")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("id", campaignId)
    .maybeSingle();

  if (cErr || !c) return null;

  const [{ data: steps }, { data: enrollments }, { data: consents }] =
    await Promise.all([
      supabase
        .from("outreach_sequence_steps")
        .select("*")
        .eq("organization_id", organizationId)
        .eq("campaign_id", campaignId)
        .order("step_order", { ascending: true }),
      supabase
        .from("outreach_enrollments")
        .select(
          "id, campaign_id, contact_id, status, current_step_order, last_dispatched_at, blocked_reason, contacts(full_name, email, country_code, external_companies(name))"
        )
        .eq("organization_id", organizationId)
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false }),
      supabase
        .from("consent_records")
        .select("contact_id, status")
        .eq("organization_id", organizationId),
    ]);

  const consentMap = new Map<string, ConsentStatus>();
  for (const row of (consents || []) as Array<Record<string, unknown>>) {
    consentMap.set(String(row.contact_id), row.status as ConsentStatus);
  }

  const mappedSteps: OutreachStepRecord[] = (
    (steps || []) as Array<Record<string, unknown>>
  ).map((s) => ({
    id: String(s.id),
    campaignId,
    stepOrder: Number(s.step_order),
    delayDays: Number(s.delay_days),
    channel: (s.channel as "email" | "whatsapp_draft") || "email",
    subjectTemplate: String(s.subject_template),
    bodyTemplate: String(s.body_template),
    knowledgeItemId: s.knowledge_item_id ? String(s.knowledge_item_id) : null,
  }));

  const mappedEnrollments: OutreachEnrollmentRecord[] = (
    (enrollments || []) as Array<Record<string, unknown>>
  ).map((e) => {
    const cid = String(e.contact_id);
    const contactRel = Array.isArray(e.contacts)
      ? (e.contacts[0] as Record<string, unknown> | undefined)
      : (e.contacts as Record<string, unknown> | null);
    const companyRel =
      contactRel && Array.isArray(contactRel.external_companies)
        ? (contactRel.external_companies[0] as Record<string, unknown> | undefined)
        : ((contactRel?.external_companies as Record<string, unknown> | null) ?? null);

    return {
      id: String(e.id),
      campaignId,
      contactId: cid,
      contactName: contactRel?.full_name ? String(contactRel.full_name) : "Contact",
      contactEmail: contactRel?.email ? String(contactRel.email) : null,
      companyName: companyRel?.name ? String(companyRel.name) : null,
      countryCode: contactRel?.country_code ? String(contactRel.country_code) : null,
      liveConsentStatus: consentMap.get(cid) || "pending",
      status: e.status as OutreachEnrollmentRecord["status"],
      currentStepOrder: Number(e.current_step_order),
      lastDispatchedAt: e.last_dispatched_at ? String(e.last_dispatched_at) : null,
      blockedReason: e.blocked_reason ? String(e.blocked_reason) : null,
    };
  });

  const counts = {
    enrolled: mappedEnrollments.filter((e) => e.status === "enrolled").length,
    blockedNoConsent: mappedEnrollments.filter((e) => e.status === "blocked_no_consent").length,
    pausedUnsubscribed: mappedEnrollments.filter((e) => e.status === "paused_unsubscribed")
      .length,
    completed: mappedEnrollments.filter((e) => e.status === "completed").length,
  };

  return {
    id: String(c.id),
    organizationId: String(c.organization_id),
    name: String(c.name),
    objective: c.objective ? String(c.objective) : null,
    targetCountryCode: c.target_country_code ? String(c.target_country_code) : null,
    targetHsCode: c.target_hs_code ? String(c.target_hs_code) : null,
    status: (c.status as CampaignStatus) || "draft",
    requireExplicitConsent: Boolean(c.require_explicit_consent),
    ownerId: String(c.owner_id),
    createdAt: String(c.created_at),
    updatedAt: String(c.updated_at),
    steps: mappedSteps,
    enrollmentCounts: counts,
    enrollments: mappedEnrollments,
  };
}

export async function createOutreachCampaign(params: {
  organizationId: string;
  ownerId: string;
  name: string;
  objective?: string | null;
  targetCountryCode?: string | null;
  targetHsCode?: string | null;
}): Promise<OutreachCampaignRecord> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("outreach_campaigns")
    .insert({
      organization_id: params.organizationId,
      owner_id: params.ownerId,
      name: params.name.trim(),
      objective: params.objective?.trim() || null,
      target_country_code: params.targetCountryCode || null,
      target_hs_code: params.targetHsCode?.trim() || null,
      status: "draft",
      require_explicit_consent: true,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create outreach campaign: ${error?.message}`);
  }

  return {
    id: String(data.id),
    organizationId: String(data.organization_id),
    name: String(data.name),
    objective: data.objective ? String(data.objective) : null,
    targetCountryCode: data.target_country_code ? String(data.target_country_code) : null,
    targetHsCode: data.target_hs_code ? String(data.target_hs_code) : null,
    status: (data.status as CampaignStatus) || "draft",
    requireExplicitConsent: true,
    ownerId: String(data.owner_id),
    createdAt: String(data.created_at),
    updatedAt: String(data.updated_at),
    steps: [],
    enrollmentCounts: {
      enrolled: 0,
      blockedNoConsent: 0,
      pausedUnsubscribed: 0,
      completed: 0,
    },
  };
}

export async function updateOutreachCampaignStatus(params: {
  organizationId: string;
  campaignId: string;
  actorId: string;
  actorRole: Role;
  status: CampaignStatus;
}): Promise<void> {
  const supabase = await createClient();

  const { data: existing, error: fErr } = await supabase
    .from("outreach_campaigns")
    .select("id, owner_id")
    .eq("organization_id", params.organizationId)
    .eq("id", params.campaignId)
    .single();

  if (fErr || !existing) {
    throw new Error("Campaign not found.");
  }

  if (
    existing.owner_id !== params.actorId &&
    params.actorRole !== "admin" &&
    params.actorRole !== "manager"
  ) {
    throw new ForbiddenError("Only the campaign owner, Manager, or Admin can modify status.");
  }

  const { error: uErr } = await supabase
    .from("outreach_campaigns")
    .update({ status: params.status })
    .eq("organization_id", params.organizationId)
    .eq("id", params.campaignId);

  if (uErr) throw new Error(`Failed to update campaign status: ${uErr.message}`);
}

export async function upsertOutreachSequenceStep(params: {
  organizationId: string;
  campaignId: string;
  stepOrder: number;
  delayDays: number;
  channel: "email" | "whatsapp_draft";
  subjectTemplate: string;
  bodyTemplate: string;
  knowledgeItemId?: string | null;
}): Promise<OutreachStepRecord> {
  const supabase = await createClient();

  if (params.knowledgeItemId) {
    const { data: kItem } = await supabase
      .from("knowledge_items")
      .select("id, approval_status, visibility")
      .eq("organization_id", params.organizationId)
      .eq("id", params.knowledgeItemId)
      .maybeSingle();

    if (!kItem || kItem.approval_status !== "approved" || kItem.visibility !== "buyer_safe") {
      throw new ForbiddenError(
        "Only approved, buyer-safe Knowledge items can be referenced in outreach sequence steps."
      );
    }
  }

  const { data, error } = await supabase
    .from("outreach_sequence_steps")
    .upsert(
      {
        organization_id: params.organizationId,
        campaign_id: params.campaignId,
        step_order: params.stepOrder,
        delay_days: params.delayDays,
        channel: params.channel,
        subject_template: params.subjectTemplate.trim(),
        body_template: params.bodyTemplate.trim(),
        knowledge_item_id: params.knowledgeItemId || null,
      },
      { onConflict: "campaign_id,step_order" }
    )
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to save sequence step: ${error?.message}`);
  }

  return {
    id: String(data.id),
    campaignId: params.campaignId,
    stepOrder: Number(data.step_order),
    delayDays: Number(data.delay_days),
    channel: (data.channel as "email" | "whatsapp_draft") || "email",
    subjectTemplate: String(data.subject_template),
    bodyTemplate: String(data.body_template),
    knowledgeItemId: data.knowledge_item_id ? String(data.knowledge_item_id) : null,
  };
}

export async function enrollContactsInCampaign(params: {
  organizationId: string;
  campaignId: string;
  actorId: string;
  contactIds: string[];
}): Promise<{
  enrolledCount: number;
  blockedNoConsentCount: number;
  pausedUnsubscribedCount: number;
}> {
  const supabase = await createClient();

  const { data: consents, error: cErr } = await supabase
    .from("consent_records")
    .select("contact_id, status")
    .eq("organization_id", params.organizationId)
    .in("contact_id", params.contactIds);

  if (cErr) throw new Error(`Failed to verify contact consent: ${cErr.message}`);

  const consentMap = new Map<string, ConsentStatus>();
  for (const row of (consents || []) as Array<Record<string, unknown>>) {
    consentMap.set(String(row.contact_id), row.status as ConsentStatus);
  }

  let enrolledCount = 0;
  let blockedNoConsentCount = 0;
  let pausedUnsubscribedCount = 0;

  const upsertRows = params.contactIds.map((contactId) => {
    const gate = evaluateConsentGate(consentMap.get(contactId) || "pending");
    if (gate.enrollmentStatus === "enrolled") enrolledCount += 1;
    else if (gate.enrollmentStatus === "paused_unsubscribed")
      pausedUnsubscribedCount += 1;
    else blockedNoConsentCount += 1;

    return {
      organization_id: params.organizationId,
      campaign_id: params.campaignId,
      contact_id: contactId,
      status: gate.enrollmentStatus,
      current_step_order: 1,
      blocked_reason: gate.reason,
      enrolled_by: params.actorId,
    };
  });

  const { error: uErr } = await supabase
    .from("outreach_enrollments")
    .upsert(upsertRows, { onConflict: "campaign_id,contact_id" });

  if (uErr) throw new Error(`Failed to enroll contacts: ${uErr.message}`);

  return { enrolledCount, blockedNoConsentCount, pausedUnsubscribedCount };
}

/**
 * Generates an explicit human-reviewable Email / WhatsApp Draft in `email_drafts`
 * ONLY after re-checking live opt-in consent (`consent_records.status === 'opted_in'`)
 * and injecting the permanent one-click `/unsubscribe/[token]` link.
 */
export async function prepareCampaignStepDraft(params: {
  organizationId: string;
  actorId: string;
  enrollmentId: string;
  stepOrder: number;
  appOrigin: string;
}): Promise<{ draftId: string; unsubscribeUrl: string }> {
  const supabase = await createClient();

  const { data: enrollment, error: eErr } = await supabase
    .from("outreach_enrollments")
    .select(
      "id, campaign_id, contact_id, status, current_step_order, contacts(id, full_name, email, country_code, external_companies(name))"
    )
    .eq("organization_id", params.organizationId)
    .eq("id", params.enrollmentId)
    .single();

  if (eErr || !enrollment) {
    throw new Error("Campaign enrollment not found.");
  }

  const contactId = String(enrollment.contact_id);
  const campaignId = String(enrollment.campaign_id);

  const [{ data: consent }, { data: campaign }, { data: step }] = await Promise.all([
    supabase
      .from("consent_records")
      .select("id, status, unsubscribe_token_hash, encrypted_unsubscribe_token")
      .eq("organization_id", params.organizationId)
      .eq("contact_id", contactId)
      .maybeSingle(),
    supabase
      .from("outreach_campaigns")
      .select("id, target_hs_code")
      .eq("organization_id", params.organizationId)
      .eq("id", campaignId)
      .single(),
    supabase
      .from("outreach_sequence_steps")
      .select("*")
      .eq("organization_id", params.organizationId)
      .eq("campaign_id", campaignId)
      .eq("step_order", params.stepOrder)
      .single(),
  ]);

  const liveConsentStatus = (consent?.status as ConsentStatus) || "pending";
  const gate = evaluateConsentGate(liveConsentStatus);

  if (!gate.allowed) {
    await supabase
      .from("outreach_enrollments")
      .update({
        status: gate.enrollmentStatus,
        blocked_reason: gate.reason,
      })
      .eq("organization_id", params.organizationId)
      .eq("id", params.enrollmentId);

    throw new ConsentBlockedError(
      gate.reason || "Outreach blocked: Contact has not opted in."
    );
  }

  if (!step || !campaign) {
    throw new Error(`Sequence step #${params.stepOrder} not configured on campaign.`);
  }

  const contactRel = Array.isArray(enrollment.contacts)
    ? (enrollment.contacts[0] as Record<string, unknown> | undefined)
    : (enrollment.contacts as Record<string, unknown> | null);
  const companyRel =
    contactRel && Array.isArray(contactRel.external_companies)
      ? (contactRel.external_companies[0] as Record<string, unknown> | undefined)
      : ((contactRel?.external_companies as Record<string, unknown> | null) ?? null);

  const recipientEmail = contactRel?.email ? String(contactRel.email).trim() : "";
  if (!recipientEmail || recipientEmail.length < 3) {
    throw new Error("Cannot generate outreach draft: Contact is missing a valid email address.");
  }

  // Resolve permanent unsubscribe token
  let rawUnsubToken = "";
  if (consent?.encrypted_unsubscribe_token) {
    try {
      rawUnsubToken = decryptOAuthToken(String(consent.encrypted_unsubscribe_token));
    } catch {
      rawUnsubToken = "";
    }
  }
  if (!rawUnsubToken && consent?.id) {
    rawUnsubToken = crypto.randomBytes(24).toString("base64url");
    await supabase
      .from("consent_records")
      .update({
        unsubscribe_token_hash: hashUnsubscribeToken(rawUnsubToken),
        encrypted_unsubscribe_token: encryptOAuthToken(rawUnsubToken),
      })
      .eq("organization_id", params.organizationId)
      .eq("id", consent.id);
  }

  const cleanOrigin = params.appOrigin.replace(/\/+$/, "");
  const unsubscribeUrl = `${cleanOrigin}/unsubscribe/${encodeURIComponent(rawUnsubToken)}`;

  const templateVars = {
    fullName: contactRel?.full_name ? String(contactRel.full_name) : "Partner",
    companyName: companyRel?.name ? String(companyRel.name) : null,
    countryCode: contactRel?.country_code ? String(contactRel.country_code) : null,
    hsCode: campaign.target_hs_code ? String(campaign.target_hs_code) : null,
  };

  const renderedSubject = renderOutreachTemplate(
    String(step.subject_template),
    templateVars
  );
  const renderedBody = appendUnsubscribeFooter(
    renderOutreachTemplate(String(step.body_template), templateVars),
    unsubscribeUrl,
    (step.channel as "email" | "whatsapp_draft") || "email"
  );

  const { data: draft, error: dErr } = await supabase
    .from("email_drafts")
    .insert({
      organization_id: params.organizationId,
      contact_id: contactId,
      created_by: params.actorId,
      owner_user_id: params.actorId,
      recipient_email: recipientEmail,
      recipient_name: templateVars.fullName,
      subject: renderedSubject,
      body: renderedBody,
      status: "ready",
      ai_generated: false,
    })
    .select("id")
    .single();

  if (dErr || !draft) {
    throw new Error(`Failed to create outreach draft: ${dErr?.message}`);
  }

  await supabase
    .from("outreach_enrollments")
    .update({
      current_step_order: params.stepOrder + 1,
      last_dispatched_at: new Date().toISOString(),
    })
    .eq("organization_id", params.organizationId)
    .eq("id", params.enrollmentId);

  return { draftId: String(draft.id), unsubscribeUrl };
}

/**
 * Public unauthenticated lookup for `/unsubscribe/[token]`.
 * Exposes ONLY minimal buyer confirmation context; zero internal CRM data.
 */
export async function getPublicUnsubscribeInfo(
  rawToken: string
): Promise<PublicUnsubscribeInfo | null> {
  if (!rawToken || rawToken.trim().length < 8) return null;
  const admin = createAdminClient();
  const tokenHash = hashUnsubscribeToken(rawToken);

  const { data: record, error } = await admin
    .from("consent_records")
    .select(
      "id, organization_id, status, revoked_at, organizations(name), contacts(full_name)"
    )
    .eq("unsubscribe_token_hash", tokenHash)
    .maybeSingle();

  if (error || !record) return null;

  const orgRel = Array.isArray(record.organizations)
    ? (record.organizations[0] as Record<string, unknown> | undefined)
    : (record.organizations as Record<string, unknown> | null);
  const contactRel = Array.isArray(record.contacts)
    ? (record.contacts[0] as Record<string, unknown> | undefined)
    : (record.contacts as Record<string, unknown> | null);

  return {
    organizationName: orgRel?.name ? String(orgRel.name) : "Trade Sender",
    contactDisplayName: contactRel?.full_name ? String(contactRel.full_name) : "Recipient",
    status: record.status as ConsentStatus,
    revokedAt: record.revoked_at ? String(record.revoked_at) : null,
  };
}

/**
 * Processes a buyer's one-click unsubscribe request on `/unsubscribe/[token]`.
 */
export async function processPublicUnsubscribe(
  rawToken: string,
  reason?: string
): Promise<PublicUnsubscribeInfo | null> {
  if (!rawToken || rawToken.trim().length < 8) return null;
  const admin = createAdminClient();
  const tokenHash = hashUnsubscribeToken(rawToken);

  const { data: record, error } = await admin
    .from("consent_records")
    .select("id, organization_id, contact_id, status")
    .eq("unsubscribe_token_hash", tokenHash)
    .maybeSingle();

  if (error || !record) return null;

  const orgId = String(record.organization_id);
  const contactId = String(record.contact_id);
  const nowIso = new Date().toISOString();

  await admin
    .from("consent_records")
    .update({
      status: "opted_out",
      consent_source: "buyer_unsubscribed",
      revoked_at: nowIso,
      revoked_reason: reason?.trim() || "Buyer clicked public unsubscribe link",
    })
    .eq("organization_id", orgId)
    .eq("id", record.id);

  await admin.from("consent_audit_events").insert({
    organization_id: orgId,
    consent_record_id: record.id,
    contact_id: contactId,
    event_type: "revoked_via_link",
    previous_status: String(record.status),
    new_status: "opted_out",
    source_detail: "public_unsubscribe_token",
    actor_id: null,
  });

  await admin
    .from("outreach_enrollments")
    .update({
      status: "paused_unsubscribed",
      blocked_reason: "Paused automatically: buyer clicked unsubscribe link.",
    })
    .eq("organization_id", orgId)
    .eq("contact_id", contactId)
    .eq("status", "enrolled");

  return getPublicUnsubscribeInfo(rawToken);
}
