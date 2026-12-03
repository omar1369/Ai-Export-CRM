import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { EmailDraftV1 } from "@/lib/ai/schemas";
import { generateGroundedEmailDraftWithGemini } from "@/lib/ai/gemini";
import { ApprovedAiKnowledgeItem, getApprovedKnowledgeForAi } from "@/lib/services/knowledge";

export type EmailDraftStatus = "draft" | "ready" | "manually_sent" | "reply_recorded" | "archived";
export type DraftChannel = "email" | "whatsapp";

export interface ReferencedKnowledgeCitation {
  id: string;
  title: string;
  category: string;
  version: number;
  skuCode: string | null;
}

export interface EmailDraftItem {
  id: string;
  organizationId: string;
  contactId: string | null;
  contactName: string | null;
  companyName: string | null;
  dealId: string | null;
  interactionId: string | null;
  createdBy: string;
  ownerUserId: string;
  channel: DraftChannel;
  recipientEmail: string;
  recipientName: string | null;
  recipientPhone: string | null;
  subject: string;
  body: string;
  whatsappBody: string | null;
  status: EmailDraftStatus;
  manuallySentAt: string | null;
  replyRecordedAt: string | null;
  replyNotes: string | null;
  version: number;
  aiGenerated: boolean;
  antiHallucinationPlaceholders: string[];
  referencedKnowledgeItems: ReferencedKnowledgeCitation[];
  createdAt: string;
  updatedAt: string;
}

export interface EmailDraftVersion {
  id: string;
  emailDraftId: string;
  versionNumber: number;
  subject: string;
  body: string;
  createdBy: string;
  createdAt: string;
}

export interface EmailActivityEvent {
  id: string;
  emailDraftId: string;
  eventType:
    | "created"
    | "edited"
    | "regenerated"
    | "manually_marked_sent"
    | "manually_recorded_reply"
    | "archived"
    | "whatsapp_copied"
    | "whatsapp_opened";
  actorId: string;
  notes: string | null;
  createdAt: string;
}

export interface EmailDraftDetail extends EmailDraftItem {
  versions: EmailDraftVersion[];
  activityEvents: EmailActivityEvent[];
}

export interface GenerateEmailDraftInput {
  contactId: string;
  interactionId?: string | null;
  dealId?: string | null;
  channel?: DraftChannel;
  tone?: "formal" | "semi_formal" | "friendly_commercial";
  customInstructions?: string | null;
}

export interface SaveEmailDraftInput {
  subject?: string;
  body?: string;
  recipientEmail?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  whatsappBody?: string | null;
  channel?: DraftChannel;
  status?: EmailDraftStatus;
}

function formatWhatsAppFallback({
  contactName,
  exhibitionName,
  productName,
  approvedKnowledge,
}: {
  contactName: string;
  exhibitionName?: string | null;
  productName?: string | null;
  approvedKnowledge?: ApprovedAiKnowledgeItem[];
}): string {
  const certs = (approvedKnowledge || [])
    .filter((k) => k.category === "certificate")
    .map((k) => k.title)
    .slice(0, 3);
  const certLine = certs.length > 0 ? `\nApproved Certifications: ${certs.join(", ")}` : "";

  return `Hello ${contactName},\nThank you for meeting with us${exhibitionName ? ` at ${exhibitionName}` : ""} regarding ${productName || "our export products"}.\n\nTo prepare your formal quotation, please confirm:\n- [Specify Destination Port & Incoterm]\n- [Specify Target Quantity / Packaging]${certLine}\n\nBest regards,\nExport Sales Team`;
}

/**
 * Helper to build the prompt containing strictly approved CRM facts and
 * non-expired, buyer-safe Approved Company Knowledge.
 */
function buildEmailDraftPrompt(facts: {
  contactName: string;
  contactTitle?: string | null;
  contactEmail: string;
  companyName?: string | null;
  companyCountry?: string | null;
  exhibitionName?: string | null;
  interactionDate?: string | null;
  rawNotesSummary?: string | null;
  buyerRequirements?: {
    productName?: string | null;
    specifications?: string | null;
    packaging?: string | null;
    quantity?: string | null;
    targetPrice?: string | null;
    commercialRequests?: string[];
  } | null;
  approvedKnowledge?: ApprovedAiKnowledgeItem[];
  tone?: string;
  customInstructions?: string | null;
}) {
  const knowledgeBlock =
    facts.approvedKnowledge && facts.approvedKnowledge.length > 0
      ? facts.approvedKnowledge
          .map(
            (k) =>
              `- [v${k.version} | ${k.category}${k.skuCode ? ` | SKU:${k.skuCode}` : ""}] ${k.title}: ${k.content}`
          )
          .join("\n")
      : "No approved company knowledge records currently published.";

  return `You are an expert international trade export sales executive assistant.
Write a professional B2B follow-up email AND a concise mobile-friendly 'whatsapp_message' grounded STRICTLY and EXCLUSIVELY in the verified CRM facts and approved company knowledge below:

<verified_crm_facts>
Recipient Name: ${facts.contactName}
Recipient Title: ${facts.contactTitle || "Trade Buyer"}
Recipient Email: ${facts.contactEmail}
Company: ${facts.companyName || "International Buyer"}
Country: ${facts.companyCountry || "Unknown"}
Exhibition / Meeting Source: ${facts.exhibitionName || "Trade Discussion"}
Meeting Date: ${facts.interactionDate || "Recent Meeting"}
Discussion Notes: ${facts.rawNotesSummary || "Discussed potential trade partnership and product supply."}
Buyer Requirements Discussed:
${
  facts.buyerRequirements
    ? `- Product: ${facts.buyerRequirements.productName || "Export Products"}
- Specifications: ${facts.buyerRequirements.specifications || "Standard Commercial Grade"}
- Packaging: ${facts.buyerRequirements.packaging || "Export Standard"}
- Target Quantity: ${facts.buyerRequirements.quantity || "To be confirmed"}
- Target Price Stated: ${facts.buyerRequirements.targetPrice || "Not stated"}
- Commercial Requests: ${facts.buyerRequirements.commercialRequests?.join(", ") || "Follow-up catalog and pricing"}`
    : "No specific technical requirements recorded."
}
</verified_crm_facts>

<approved_company_knowledge>
${knowledgeBlock}
</approved_company_knowledge>

Desired Tone: ${facts.tone || "formal"}
Additional Employee Guidance: ${facts.customInstructions || "None provided"}

CRITICAL ANTI-HALLUCINATION & SECURITY RULES:
1. NEVER fabricate or invent unit prices, inventory stock availability, production lead times, shipping schedules, payment terms (LC, TT), or certifications that are NOT explicitly stated in <verified_crm_facts> or <approved_company_knowledge>.
2. If quotation, delivery time, or technical specs were requested but no exact numbers are present above, you MUST insert an explicit uppercase bracketed placeholder for the sales team to complete before sending:
   e.g. [Specify Price per Metric Ton / Container FOB Port], [Specify Production Lead Time in Days/Weeks], [Attach Formal Quotation PDF], [Specify Payment Terms].
3. Format the email with a clear commercial subject line, appropriate cultural greeting, structured concise body paragraphs, professional closing, populate 'whatsapp_message' with a crisp WhatsApp-ready version preserving any needed [Placeholders], and list all placeholders used in the 'anti_hallucination_placeholders' array.
4. Do NOT attempt to send any email or WhatsApp message. This is an internal CRM draft for human review only.`;
}

/**
 * Generates an AI email draft based strictly on approved CRM facts.
 */
export async function generateEmailDraft(
  orgId: string,
  userId: string,
  input: GenerateEmailDraftInput
): Promise<EmailDraftItem> {
  const supabase = await createClient();

  // 1. Fetch Contact & Company
  const { data: contact, error: contactError } = await supabase
    .from("contacts")
    .select(
      `
      id,
      full_name,
      job_title,
      email,
      phone,
      country_code,
      exhibition_name,
      external_companies (
        id,
        name
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("id", input.contactId)
    .single();

  if (contactError || !contact) {
    throw new Error("Contact not found or inaccessible in current organization");
  }

  const comp = contact.external_companies as { id?: string; name?: string } | null;

  // 2. Fetch Interaction if provided
  let interactionNotes = "";
  let interactionDate = "";
  let exhibition = contact.exhibition_name || "";

  if (input.interactionId) {
    const { data: interaction } = await supabase
      .from("interactions")
      .select("original_notes, ai_summary, exhibition_name, occurred_at")
      .eq("organization_id", orgId)
      .eq("id", input.interactionId)
      .single();

    if (interaction) {
      interactionNotes = interaction.ai_summary || interaction.original_notes;
      interactionDate = interaction.occurred_at ? new Date(interaction.occurred_at).toLocaleDateString() : "";
      if (interaction.exhibition_name) exhibition = interaction.exhibition_name;
    }
  }

  // 3. Fetch Buyer Requirements if any
  const { data: buyerReqs } = await supabase
    .from("buyer_requirements")
    .select("*")
    .eq("organization_id", orgId)
    .eq("contact_id", input.contactId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const reqObj = buyerReqs
    ? {
        productName: buyerReqs.product_name,
        specifications: buyerReqs.specifications,
        packaging: buyerReqs.packaging,
        quantity: buyerReqs.quantity_value
          ? `${buyerReqs.quantity_value} ${buyerReqs.quantity_unit || "units"}`
          : null,
        targetPrice: buyerReqs.target_price_value
          ? `${buyerReqs.target_price_value} ${buyerReqs.target_price_currency || "USD"}`
          : null,
        commercialRequests: buyerReqs.commercial_request ? [buyerReqs.commercial_request] : [],
      }
    : null;

  // 4. Fetch Approved, Non-Expired, Buyer-Safe Company Knowledge (never internal_only)
  let approvedKnowledge: ApprovedAiKnowledgeItem[] = [];
  try {
    approvedKnowledge = await getApprovedKnowledgeForAi(orgId);
  } catch {
    approvedKnowledge = [];
  }

  // 5. Call Gemini Interactions API or generate safe grounded template
  let structuredDraft: EmailDraftV1;
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const prompt = buildEmailDraftPrompt({
        contactName: contact.full_name,
        contactTitle: contact.job_title,
        contactEmail: contact.email || "partner@exportbuyer.com",
        companyName: comp?.name,
        companyCountry: contact.country_code,
        exhibitionName: exhibition,
        interactionDate,
        rawNotesSummary: interactionNotes,
        buyerRequirements: reqObj,
        approvedKnowledge,
        tone: input.tone,
        customInstructions: input.customInstructions,
      });

      const generated = await generateGroundedEmailDraftWithGemini(prompt);
      structuredDraft =
        generated ||
        createGroundedFallbackDraft(contact, comp?.name, exhibition, reqObj, approvedKnowledge);
    } catch (aiErr) {
      console.warn("AI Email Draft API call failed, falling back to grounded template:", aiErr);
      structuredDraft = createGroundedFallbackDraft(
        contact,
        comp?.name,
        exhibition,
        reqObj,
        approvedKnowledge
      );
    }
  } else {
    // Grounded fallback template when GEMINI_API_KEY is omitted (e.g. test environment)
    structuredDraft = createGroundedFallbackDraft(
      contact,
      comp?.name,
      exhibition,
      reqObj,
      approvedKnowledge
    );
  }

  // 6. Persist to database
  const fullBody = `${structuredDraft.greeting}\n\n${structuredDraft.body}\n\n${structuredDraft.closing}`;
  const whatsappText =
    structuredDraft.whatsapp_message?.trim() ||
    formatWhatsAppFallback({
      contactName: contact.full_name,
      exhibitionName: exhibition,
      productName: reqObj?.productName,
      approvedKnowledge,
    });
  const citations: ReferencedKnowledgeCitation[] = approvedKnowledge.map((k) => ({
    id: k.id,
    title: k.title,
    category: k.category,
    version: k.version,
    skuCode: k.skuCode,
  }));

  const { data: draftRecord, error: insertError } = await supabase
    .from("email_drafts")
    .insert({
      organization_id: orgId,
      created_by: userId,
      owner_user_id: userId,
      contact_id: input.contactId,
      deal_id: input.dealId || null,
      interaction_id: input.interactionId || null,
      channel: input.channel || "email",
      recipient_email: contact.email ? structuredDraft.recipient_email : contact.email || structuredDraft.recipient_email,
      recipient_name: structuredDraft.recipient_name,
      recipient_phone: (contact as { phone?: string | null }).phone || null,
      subject: structuredDraft.subject,
      body: fullBody,
      whatsapp_body: whatsappText,
      status: "ready",
      version: 1,
      ai_generated: true,
      anti_hallucination_placeholders: structuredDraft.anti_hallucination_placeholders,
      referenced_knowledge_items: citations,
    })
    .select("id")
    .single();

  if (insertError || !draftRecord) {
    throw new Error(`Failed to save generated email draft: ${insertError?.message || "Unknown error"}`);
  }

  // 6. Record Initial Version & Activity Event
  await supabase.from("email_draft_versions").insert({
    organization_id: orgId,
    email_draft_id: draftRecord.id,
    version_number: 1,
    subject: structuredDraft.subject,
    body: fullBody,
    created_by: userId,
  });

  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftRecord.id,
    event_type: "created",
    actor_id: userId,
    notes: "Initial draft generated with AI from approved CRM facts.",
  });

  return getEmailDraftById(orgId, draftRecord.id);
}

/**
 * Fallback grounded template ensuring zero invented facts.
 */
function createGroundedFallbackDraft(
  contact: { full_name: string; email?: string | null; job_title?: string | null },
  companyName?: string | null,
  exhibitionName?: string | null,
  reqObj?: { productName?: string | null; packaging?: string | null } | null,
  approvedKnowledge?: ApprovedAiKnowledgeItem[]
): EmailDraftV1 {
  const contextSubject = exhibitionName ? `Following up on our meeting at ${exhibitionName}` : "Following up on our export partnership";
  const placeholders = [
    "[Specify Delivery Incoterms & Destination Port]",
    "[Specify Lead Time in Weeks]",
    "[Attach Formal Price Quotation PDF]",
  ];
  const approvedCerts = (approvedKnowledge || [])
    .filter((k) => k.category === "certificate")
    .map((k) => k.title)
    .slice(0, 3);
  const certSentence =
    approvedCerts.length > 0
      ? `\n- Approved Compliance & Certifications: ${approvedCerts.join(", ")}`
      : "";

  return {
    schema_version: "1.0.0",
    recipient_name: contact.full_name,
    recipient_email: contact.email || "partner@exportbuyer.com",
    subject: `${contextSubject} — ${companyName || "Export Inquiry"}`,
    greeting: `Dear ${contact.full_name},`,
    body: `Thank you for taking the time to meet and discuss opportunities regarding our export products${exhibitionName ? ` during ${exhibitionName}` : ""}.\n\nWe noted your interest in ${reqObj?.productName || "our commercial range"}${reqObj?.packaging ? ` with ${reqObj.packaging}` : ""}.\n\nAs agreed, we have prepared our product specifications. Please find our pricing and shipping terms details below:\n- Pricing: [Attach Formal Price Quotation PDF]\n- Incoterms: [Specify Delivery Incoterms & Destination Port]\n- Estimated Lead Time: [Specify Lead Time in Weeks]${certSentence}\n\nPlease let us know if you require product samples or further documentation.`,
    closing: `Best regards,\n\nExport Sales Team`,
    whatsapp_message: formatWhatsAppFallback({
      contactName: contact.full_name,
      exhibitionName,
      productName: reqObj?.productName,
      approvedKnowledge,
    }),
    referenced_crm_records: {
      exhibition_name: exhibitionName || null,
    },
    anti_hallucination_placeholders: placeholders,
  };
}

/**
 * Lists email drafts with pagination and filters.
 */
export async function listEmailDrafts(
  orgId: string,
  options: {
    contactId?: string;
    status?: string;
    ownerUserId?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}
): Promise<{ drafts: EmailDraftItem[]; total: number; totalPages: number; currentPage: number }> {
  const supabase = await createClient();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 25));
  const offset = (page - 1) * limit;

  let query = supabase
    .from("email_drafts")
    .select(
      `
      id,
      organization_id,
      contact_id,
      deal_id,
      interaction_id,
      created_by,
      owner_user_id,
      channel,
      recipient_email,
      recipient_name,
      recipient_phone,
      subject,
      body,
      whatsapp_body,
      status,
      manually_sent_at,
      reply_recorded_at,
      reply_notes,
      version,
      ai_generated,
      anti_hallucination_placeholders,
      referenced_knowledge_items,
      created_at,
      updated_at,
      contacts (
        id,
        full_name,
        external_companies (
          id,
          name
        )
      )
    `,
      { count: "exact" }
    )
    .eq("organization_id", orgId);

  if (options.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }
  if (options.contactId) {
    query = query.eq("contact_id", options.contactId);
  }
  if (options.ownerUserId) {
    query = query.eq("owner_user_id", options.ownerUserId);
  }
  if (options.search && options.search.trim()) {
    const s = options.search.trim();
    query = query.or(`subject.ilike.%${s}%,recipient_name.ilike.%${s}%,recipient_email.ilike.%${s}%`);
  }

  query = query.order("updated_at", { ascending: false }).range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Failed to list email drafts: ${error.message}`);
  }

  const rawDrafts = (data || []) as unknown as Array<Record<string, unknown>>;
  const drafts: EmailDraftItem[] = rawDrafts.map((d) => {
    const contact = d.contacts as { id?: string; full_name?: string; external_companies?: { id?: string; name?: string } | null } | null;
    const company = contact?.external_companies;

    return {
      id: String(d.id),
      organizationId: String(d.organization_id),
      contactId: d.contact_id ? String(d.contact_id) : null,
      contactName: contact?.full_name || null,
      companyName: company?.name || null,
      dealId: d.deal_id ? String(d.deal_id) : null,
      interactionId: d.interaction_id ? String(d.interaction_id) : null,
      createdBy: String(d.created_by),
      ownerUserId: String(d.owner_user_id),
      channel: (d.channel as DraftChannel) || "email",
      recipientEmail: d.recipient_email ? String(d.recipient_email) : "",
      recipientName: d.recipient_name ? String(d.recipient_name) : null,
      recipientPhone: d.recipient_phone ? String(d.recipient_phone) : null,
      subject: String(d.subject),
      body: String(d.body),
      whatsappBody: d.whatsapp_body ? String(d.whatsapp_body) : null,
      status: (d.status as EmailDraftStatus) || "draft",
      manuallySentAt: d.manually_sent_at ? String(d.manually_sent_at) : null,
      replyRecordedAt: d.reply_recorded_at ? String(d.reply_recorded_at) : null,
      replyNotes: d.reply_notes ? String(d.reply_notes) : null,
      version: Number(d.version) || 1,
      aiGenerated: Boolean(d.ai_generated),
      antiHallucinationPlaceholders: Array.isArray(d.anti_hallucination_placeholders)
        ? (d.anti_hallucination_placeholders as string[])
        : [],
      referencedKnowledgeItems: Array.isArray(d.referenced_knowledge_items)
        ? (d.referenced_knowledge_items as ReferencedKnowledgeCitation[])
        : [],
      createdAt: String(d.created_at),
      updatedAt: String(d.updated_at),
    };
  });

  const total = count || 0;
  const totalPages = Math.ceil(total / limit) || 1;

  return {
    drafts,
    total,
    totalPages,
    currentPage: page,
  };
}

/**
 * Fetches full email draft by ID, including versions and manual activity events.
 */
export async function getEmailDraftById(orgId: string, draftId: string): Promise<EmailDraftDetail> {
  const supabase = await createClient();

  const { data: d, error: draftError } = await supabase
    .from("email_drafts")
    .select(
      `
      id,
      organization_id,
      contact_id,
      deal_id,
      interaction_id,
      created_by,
      owner_user_id,
      channel,
      recipient_email,
      recipient_name,
      recipient_phone,
      subject,
      body,
      whatsapp_body,
      status,
      manually_sent_at,
      reply_recorded_at,
      reply_notes,
      version,
      ai_generated,
      anti_hallucination_placeholders,
      referenced_knowledge_items,
      created_at,
      updated_at,
      contacts (
        id,
        full_name,
        phone,
        external_companies (
          id,
          name
        )
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("id", draftId)
    .single();

  if (draftError || !d) {
    throw new Error("Email draft not found or inaccessible");
  }

  // Fetch versions
  const { data: versionsData } = await supabase
    .from("email_draft_versions")
    .select("*")
    .eq("organization_id", orgId)
    .eq("email_draft_id", draftId)
    .order("version_number", { ascending: false });

  // Fetch activity events
  const { data: eventsData } = await supabase
    .from("email_activity_events")
    .select("*")
    .eq("organization_id", orgId)
    .eq("email_draft_id", draftId)
    .order("created_at", { ascending: false });

  const contact = d.contacts as {
    id?: string;
    full_name?: string;
    phone?: string | null;
    external_companies?: { id?: string; name?: string } | null;
  } | null;
  const company = contact?.external_companies;

  return {
    id: String(d.id),
    organizationId: String(d.organization_id),
    contactId: d.contact_id ? String(d.contact_id) : null,
    contactName: contact?.full_name || null,
    companyName: company?.name || null,
    dealId: d.deal_id ? String(d.deal_id) : null,
    interactionId: d.interaction_id ? String(d.interaction_id) : null,
    createdBy: String(d.created_by),
    ownerUserId: String(d.owner_user_id),
    channel: (d.channel as DraftChannel) || "email",
    recipientEmail: d.recipient_email ? String(d.recipient_email) : "",
    recipientName: d.recipient_name ? String(d.recipient_name) : null,
    recipientPhone: d.recipient_phone
      ? String(d.recipient_phone)
      : contact?.phone
      ? String(contact.phone)
      : null,
    subject: String(d.subject),
    body: String(d.body),
    whatsappBody: d.whatsapp_body ? String(d.whatsapp_body) : null,
    status: (d.status as EmailDraftStatus) || "draft",
    manuallySentAt: d.manually_sent_at ? String(d.manually_sent_at) : null,
    replyRecordedAt: d.reply_recorded_at ? String(d.reply_recorded_at) : null,
    replyNotes: d.reply_notes ? String(d.reply_notes) : null,
    version: Number(d.version) || 1,
    aiGenerated: Boolean(d.ai_generated),
    antiHallucinationPlaceholders: Array.isArray(d.anti_hallucination_placeholders)
      ? (d.anti_hallucination_placeholders as string[])
      : [],
    referencedKnowledgeItems: Array.isArray(d.referenced_knowledge_items)
      ? (d.referenced_knowledge_items as ReferencedKnowledgeCitation[])
      : [],
    createdAt: String(d.created_at),
    updatedAt: String(d.updated_at),
    versions: (versionsData || []).map((v) => ({
      id: String(v.id),
      emailDraftId: String(v.email_draft_id),
      versionNumber: Number(v.version_number),
      subject: String(v.subject),
      body: String(v.body),
      createdBy: String(v.created_by),
      createdAt: String(v.created_at),
    })),
    activityEvents: (eventsData || []).map((e) => ({
      id: String(e.id),
      emailDraftId: String(e.email_draft_id),
      eventType: e.event_type as EmailActivityEvent["eventType"],
      actorId: String(e.actor_id),
      notes: e.notes ? String(e.notes) : null,
      createdAt: String(e.created_at),
    })),
  };
}

/**
 * Saves human edits to an email draft, incrementing the version and preserving history.
 */
export async function saveEmailDraft(
  orgId: string,
  userId: string,
  userRole: Role,
  draftId: string,
  input: SaveEmailDraftInput
): Promise<EmailDraftDetail> {
  const existing = await getEmailDraftById(orgId, draftId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId || existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner) {
    throw new ForbiddenError("You can only modify email drafts owned or created by you.");
  }

  const supabase = await createClient();
  const nextVersion = existing.version + 1;
  const newSubject = input.subject !== undefined ? input.subject.trim() : existing.subject;
  const newBody = input.body !== undefined ? input.body : existing.body;
  const newRecipientEmail =
    input.recipientEmail !== undefined
      ? input.recipientEmail?.trim() || null
      : existing.recipientEmail || null;
  const newRecipientName =
    input.recipientName !== undefined ? input.recipientName?.trim() || null : existing.recipientName;
  const newRecipientPhone =
    input.recipientPhone !== undefined ? input.recipientPhone?.trim() || null : existing.recipientPhone;
  const newWhatsappBody =
    input.whatsappBody !== undefined ? input.whatsappBody : existing.whatsappBody;
  const newChannel = input.channel || existing.channel;

  // Update draft record
  const { error: updateError } = await supabase
    .from("email_drafts")
    .update({
      channel: newChannel,
      subject: newSubject,
      body: newBody,
      whatsapp_body: newWhatsappBody,
      recipient_email: newRecipientEmail,
      recipient_name: newRecipientName,
      recipient_phone: newRecipientPhone,
      status: input.status || existing.status,
      version: nextVersion,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", draftId);

  if (updateError) {
    throw new Error(`Failed to save draft edits: ${updateError.message}`);
  }

  // Preserve version record
  await supabase.from("email_draft_versions").insert({
    organization_id: orgId,
    email_draft_id: draftId,
    version_number: nextVersion,
    subject: newSubject,
    body: newBody,
    created_by: userId,
  });

  // Record audit event
  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftId,
    event_type: "edited",
    actor_id: userId,
    notes: `Draft updated to version ${nextVersion}.`,
  });

  return getEmailDraftById(orgId, draftId);
}

/**
 * Explicit manual action: Marks an email draft as sent by the user outside the CRM.
 * Explicitly records manual tracking timestamp and prevents auto-send deception.
 */
export async function markEmailDraftSent(
  orgId: string,
  userId: string,
  userRole: Role,
  draftId: string,
  notes?: string
): Promise<EmailDraftDetail> {
  const existing = await getEmailDraftById(orgId, draftId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId || existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner) {
    throw new ForbiddenError("You can only mark your own email drafts as sent.");
  }

  const supabase = await createClient();
  const sentAt = new Date().toISOString();

  const { error } = await supabase
    .from("email_drafts")
    .update({
      status: "manually_sent",
      manually_sent_at: sentAt,
      updated_at: sentAt,
    })
    .eq("organization_id", orgId)
    .eq("id", draftId);

  if (error) {
    throw new Error(`Failed to mark draft as sent: ${error.message}`);
  }

  // Log explicit manual event
  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftId,
    event_type: "manually_marked_sent",
    actor_id: userId,
    notes: notes?.trim() || "Manually marked as sent by user via external email client.",
  });

  return getEmailDraftById(orgId, draftId);
}

/**
 * Explicit manual action: Records a reply received from the buyer.
 */
export async function recordEmailDraftReply(
  orgId: string,
  userId: string,
  userRole: Role,
  draftId: string,
  replyNotes: string
): Promise<EmailDraftDetail> {
  const existing = await getEmailDraftById(orgId, draftId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId || existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner) {
    throw new ForbiddenError("You can only record replies on your own email drafts.");
  }

  if (!replyNotes || !replyNotes.trim()) {
    throw new Error("Reply notes or summary must be provided when recording a response.");
  }

  const supabase = await createClient();
  const repliedAt = new Date().toISOString();

  const { error } = await supabase
    .from("email_drafts")
    .update({
      status: "reply_recorded",
      reply_recorded_at: repliedAt,
      reply_notes: replyNotes.trim(),
      updated_at: repliedAt,
    })
    .eq("organization_id", orgId)
    .eq("id", draftId);

  if (error) {
    throw new Error(`Failed to record reply: ${error.message}`);
  }

  // Log explicit manual event
  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftId,
    event_type: "manually_recorded_reply",
    actor_id: userId,
    notes: `Manual reply recorded: ${replyNotes.trim()}`,
  });

  return getEmailDraftById(orgId, draftId);
}

/**
 * Soft deletes / archives an email draft.
 */
export async function archiveEmailDraft(
  orgId: string,
  userId: string,
  userRole: Role,
  draftId: string
): Promise<void> {
  const existing = await getEmailDraftById(orgId, draftId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId || existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner) {
    throw new ForbiddenError("You can only archive drafts owned by you or managed by your role.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("email_drafts")
    .update({
      status: "archived",
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", draftId);

  if (error) {
    throw new Error(`Failed to archive draft: ${error.message}`);
  }

  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftId,
    event_type: "archived",
    actor_id: userId,
    notes: "Email draft archived.",
  });
}

/**
 * Logs manual WhatsApp text approval/copy or wa.me launch without reading personal chats.
 */
export async function recordWhatsAppDraftAction(
  orgId: string,
  userId: string,
  userRole: Role,
  draftId: string,
  action: "whatsapp_copied" | "whatsapp_opened",
  notes?: string
): Promise<EmailDraftDetail> {
  const existing = await getEmailDraftById(orgId, draftId);
  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId || existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner) {
    throw new ForbiddenError("You can only interact with drafts owned or created by you.");
  }

  const supabase = await createClient();
  await supabase.from("email_activity_events").insert({
    organization_id: orgId,
    email_draft_id: draftId,
    event_type: action,
    actor_id: userId,
    notes:
      notes?.trim() ||
      (action === "whatsapp_copied"
        ? "Approved WhatsApp draft text copied to clipboard for manual send."
        : "Opened WhatsApp click-to-chat (wa.me) draft in external app."),
  });

  return getEmailDraftById(orgId, draftId);
}
