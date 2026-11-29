import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";

export interface InteractionListOptions {
  contactId?: string;
  companyId?: string;
  type?: string;
  page?: number;
  limit?: number;
}

export interface InteractionListItem {
  id: string;
  contactId: string;
  contactName: string | null;
  companyId: string | null;
  companyName: string | null;
  type: string;
  occurredAt: string;
  location: string | null;
  exhibitionName: string | null;
  originalNotes: string;
  aiSummary: string | null;
  createdAt: string;
}

export interface InteractionDetail {
  id: string;
  organizationId: string;
  contactId: string;
  contactName: string | null;
  companyId: string | null;
  companyName: string | null;
  type: string;
  occurredAt: string;
  location: string | null;
  exhibitionName: string | null;
  originalNotes: string;
  aiSummary: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  buyerRequirements: Array<{
    id: string;
    productName: string;
    specifications: string | null;
    packaging: string | null;
    quantityValue: number | null;
    quantityUnit: string | null;
    frequency: string | null;
    privateLabel: boolean;
    targetPriceValue: number | null;
    targetPriceCurrency: string | null;
    commercialRequest: string | null;
    missingInformation: string | null;
  }>;
  attachments: Array<{
    id: string;
    storagePath: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: string;
  }>;
}

/**
 * 1. List interactions in active organization.
 */
export async function listInteractions(
  organizationId: string,
  options: InteractionListOptions = {}
): Promise<{
  interactions: InteractionListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const supabase = await createClient();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 25));
  const offset = (page - 1) * limit;

  let query = supabase
    .from("interactions")
    .select(
      `
      id,
      contact_id,
      external_company_id,
      type,
      occurred_at,
      location,
      exhibition_name,
      original_notes,
      ai_summary,
      created_at,
      contacts (
        id,
        full_name
      ),
      external_companies (
        id,
        name
      )
    `,
      { count: "exact" }
    )
    .eq("organization_id", organizationId);

  if (options.contactId) {
    query = query.eq("contact_id", options.contactId);
  }
  if (options.companyId) {
    query = query.eq("external_company_id", options.companyId);
  }
  if (options.type) {
    query = query.eq("type", options.type);
  }

  const { data, count, error } = await query
    .order("occurred_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error || !data) {
    return { interactions: [], total: 0, page, limit, totalPages: 0 };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const interactions: InteractionListItem[] = (data as any[]).map((row) => {
    const contactObj = row.contacts as { id: string; full_name: string } | null;
    const companyObj = row.external_companies as { id: string; name: string } | null;
    return {
      id: row.id,
      contactId: row.contact_id,
      contactName: contactObj?.full_name || null,
      companyId: row.external_company_id,
      companyName: companyObj?.name || null,
      type: row.type,
      occurredAt: row.occurred_at,
      location: row.location,
      exhibitionName: row.exhibition_name,
      originalNotes: row.original_notes,
      aiSummary: row.ai_summary,
      createdAt: row.created_at,
    };
  });

  const total = count || 0;
  const totalPages = Math.ceil(total / limit);

  return {
    interactions,
    total,
    page,
    limit,
    totalPages,
  };
}

/**
 * 2. Get interaction by ID with strictly separated raw notes, AI summary, and buyer requirements.
 */
export async function getInteractionById(
  organizationId: string,
  interactionId: string
): Promise<InteractionDetail | null> {
  const supabase = await createClient();

  const { data: interaction, error } = await supabase
    .from("interactions")
    .select(
      `
      *,
      contacts (
        id,
        full_name
      ),
      external_companies (
        id,
        name
      )
    `
    )
    .eq("id", interactionId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error || !interaction) {
    return null;
  }

  // Fetch buyer requirements linked to this interaction
  const { data: requirements } = await supabase
    .from("buyer_requirements")
    .select("*")
    .eq("interaction_id", interactionId)
    .eq("organization_id", organizationId);

  // Fetch attachments linked to this interaction
  const { data: attachments } = await supabase
    .from("attachments")
    .select("*")
    .eq("interaction_id", interactionId)
    .eq("organization_id", organizationId);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const contactObj = interaction.contacts as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const companyObj = interaction.external_companies as any;

  return {
    id: interaction.id,
    organizationId: interaction.organization_id,
    contactId: interaction.contact_id,
    contactName: contactObj?.full_name || null,
    companyId: interaction.external_company_id,
    companyName: companyObj?.name || null,
    type: interaction.type,
    occurredAt: interaction.occurred_at,
    location: interaction.location,
    exhibitionName: interaction.exhibition_name,
    originalNotes: interaction.original_notes,
    aiSummary: interaction.ai_summary,
    createdBy: interaction.created_by,
    createdAt: interaction.created_at,
    updatedAt: interaction.updated_at,
    buyerRequirements: (requirements || []).map((r) => ({
      id: r.id,
      productName: r.product_name,
      specifications: r.specifications,
      packaging: r.packaging,
      quantityValue: r.quantity_value ? Number(r.quantity_value) : null,
      quantityUnit: r.quantity_unit,
      frequency: r.frequency,
      privateLabel: r.private_label || false,
      targetPriceValue: r.target_price_value ? Number(r.target_price_value) : null,
      targetPriceCurrency: r.target_price_currency,
      commercialRequest: r.commercial_request,
      missingInformation: r.missing_information,
    })),
    attachments: (attachments || []).map((a) => ({
      id: a.id,
      storagePath: a.storage_path,
      originalFilename: a.original_filename,
      mimeType: a.mime_type,
      sizeBytes: Number(a.size_bytes),
      createdAt: a.created_at,
    })),
  };
}

/**
 * 3. Update interaction notes. Creator or manager/admin allowed.
 */
export async function updateInteractionNotes(
  organizationId: string,
  callerUserId: string,
  callerRole: Role,
  interactionId: string,
  originalNotes: string
): Promise<void> {
  const supabase = await createClient();

  // Fetch interaction to verify permission
  const { data: existing, error: fetchErr } = await supabase
    .from("interactions")
    .select("id, created_by")
    .eq("id", interactionId)
    .eq("organization_id", organizationId)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Interaction not found or inaccessible");
  }

  const isCreator = existing.created_by === callerUserId;
  const isManagerOrAdmin = callerRole === "manager" || callerRole === "admin";

  if (!isCreator && !isManagerOrAdmin) {
    throw new ForbiddenError("Only the author or a manager can edit meeting notes");
  }

  const { error } = await supabase
    .from("interactions")
    .update({
      original_notes: originalNotes.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", interactionId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(error.message || "Failed to update interaction notes");
  }
}

export interface UpdateBuyerRequirementPayload {
  productName?: string;
  specifications?: string | null;
  packaging?: string | null;
  quantityValue?: number | null;
  quantityUnit?: string | null;
  frequency?: string | null;
  privateLabel?: boolean;
  targetPriceValue?: number | null;
  targetPriceCurrency?: string | null;
  commercialRequest?: string | null;
  missingInformation?: string | null;
}

/**
 * 4. Update buyer requirement specifications.
 */
export async function updateBuyerRequirement(
  organizationId: string,
  requirementId: string,
  payload: UpdateBuyerRequirementPayload
): Promise<void> {
  const supabase = await createClient();

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.productName !== undefined) updates.product_name = payload.productName.trim();
  if (payload.specifications !== undefined) updates.specifications = payload.specifications;
  if (payload.packaging !== undefined) updates.packaging = payload.packaging;
  if (payload.quantityValue !== undefined) updates.quantity_value = payload.quantityValue;
  if (payload.quantityUnit !== undefined) updates.quantity_unit = payload.quantityUnit;
  if (payload.frequency !== undefined) updates.frequency = payload.frequency;
  if (payload.privateLabel !== undefined) updates.private_label = payload.privateLabel;
  if (payload.targetPriceValue !== undefined) updates.target_price_value = payload.targetPriceValue;
  if (payload.targetPriceCurrency !== undefined) updates.target_price_currency = payload.targetPriceCurrency;
  if (payload.commercialRequest !== undefined) updates.commercial_request = payload.commercialRequest;
  if (payload.missingInformation !== undefined) updates.missing_information = payload.missingInformation;

  const { error } = await supabase
    .from("buyer_requirements")
    .update(updates)
    .eq("id", requirementId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(error.message || "Failed to update buyer requirements");
  }
}
