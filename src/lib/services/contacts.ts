import { createClient } from "@/lib/supabase/server";
import { Role, canEditContact, canDeleteContact, ForbiddenError } from "@/lib/auth/authorization";

export interface ContactListOptions {
  search?: string;
  assignedTo?: string;
  leadSource?: string;
  status?: string;
  countryCode?: string;
  page?: number;
  limit?: number;
}

export interface ContactListItem {
  id: string;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  countryCode: string | null;
  city: string | null;
  leadSource: string;
  exhibitionName: string | null;
  status: string;
  assignedTo: string | null;
  assignedName: string | null;
  companyId: string | null;
  companyName: string | null;
  createdAt: string;
}

export interface ContactDetail {
  id: string;
  organizationId: string;
  externalCompanyId: string | null;
  companyName: string | null;
  assignedTo: string | null;
  assignedName: string | null;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  countryCode: string | null;
  city: string | null;
  leadSource: string;
  leadSourceDetail: string | null;
  exhibitionName: string | null;
  exhibitionDate: string | null;
  exhibitionLocation: string | null;
  status: string;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  // Related lists
  interactions: Array<{
    id: string;
    type: string;
    occurredAt: string;
    location: string | null;
    exhibitionName: string | null;
    originalNotes: string;
    aiSummary: string | null;
    createdByName: string | null;
  }>;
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
  tasks: Array<{
    id: string;
    title: string;
    description: string | null;
    dueAt: string | null;
    priority: "low" | "medium" | "high" | "urgent";
    status: "pending" | "in_progress" | "completed" | "cancelled";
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
 * 1. List contacts within the organization with search, filters, and pagination.
 */
export async function listContacts(
  organizationId: string,
  options: ContactListOptions = {}
): Promise<{
  contacts: ContactListItem[];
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
    .from("contacts")
    .select(
      `
      id,
      full_name,
      job_title,
      email,
      phone,
      country_code,
      city,
      lead_source,
      exhibition_name,
      status,
      assigned_to,
      created_at,
      external_companies (
        id,
        name
      )
    `,
      { count: "exact" }
    )
    .eq("organization_id", organizationId)
    .is("archived_at", null);

  // Filters
  if (options.status) {
    query = query.eq("status", options.status);
  }
  if (options.leadSource) {
    query = query.eq("lead_source", options.leadSource);
  }
  if (options.countryCode) {
    query = query.eq("country_code", options.countryCode.toUpperCase());
  }
  if (options.assignedTo) {
    query = query.eq("assigned_to", options.assignedTo);
  }

  // Search filter
  if (options.search && options.search.trim().length > 0) {
    const term = `%${options.search.trim().toLowerCase()}%`;
    query = query.or(
      `full_name.ilike.${term},email.ilike.${term},phone.ilike.${term}`
    );
  }

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error || !data) {
    return { contacts: [], total: 0, page, limit, totalPages: 0 };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const contacts: ContactListItem[] = (data as any[]).map((row) => {
    const comp = row.external_companies as { id: string; name: string } | null;
    return {
      id: row.id,
      fullName: row.full_name,
      jobTitle: row.job_title,
      email: row.email,
      phone: row.phone,
      countryCode: row.country_code,
      city: row.city,
      leadSource: row.lead_source,
      exhibitionName: row.exhibition_name,
      status: row.status,
      assignedTo: row.assigned_to,
      assignedName: null,
      companyId: comp?.id || null,
      companyName: comp?.name || null,
      createdAt: row.created_at,
    };
  });

  const total = count || 0;
  const totalPages = Math.ceil(total / limit);

  return {
    contacts,
    total,
    page,
    limit,
    totalPages,
  };
}

/**
 * 2. Get contact by ID with joined related records.
 */
export async function getContactById(
  organizationId: string,
  contactId: string
): Promise<ContactDetail | null> {
  const supabase = await createClient();

  // 1. Fetch Contact & Company
  const { data: contact, error: contactErr } = await supabase
    .from("contacts")
    .select(
      `
      *,
      external_companies (
        id,
        name
      )
    `
    )
    .eq("id", contactId)
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    .maybeSingle();

  if (contactErr || !contact) {
    return null;
  }

  // 2. Fetch Interactions
  const { data: interactions } = await supabase
    .from("interactions")
    .select("*")
    .eq("contact_id", contactId)
    .eq("organization_id", organizationId)
    .order("occurred_at", { ascending: false });

  // 3. Fetch Buyer Requirements
  const { data: buyerReqs } = await supabase
    .from("buyer_requirements")
    .select("*")
    .eq("contact_id", contactId)
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  // 4. Fetch Tasks
  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .eq("contact_id", contactId)
    .eq("organization_id", organizationId)
    .order("due_at", { ascending: true });

  // 5. Fetch Attachments
  const { data: attachments } = await supabase
    .from("attachments")
    .select("*")
    .eq("contact_id", contactId)
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const comp = contact.external_companies as any;

  return {
    id: contact.id,
    organizationId: contact.organization_id,
    externalCompanyId: contact.external_company_id,
    companyName: comp?.name || null,
    assignedTo: contact.assigned_to,
    assignedName: null,
    fullName: contact.full_name,
    jobTitle: contact.job_title,
    email: contact.email,
    phone: contact.phone,
    website: contact.website,
    countryCode: contact.country_code,
    city: contact.city,
    leadSource: contact.lead_source,
    leadSourceDetail: contact.lead_source_detail,
    exhibitionName: contact.exhibition_name,
    exhibitionDate: contact.exhibition_date,
    exhibitionLocation: contact.exhibition_location,
    status: contact.status,
    notes: contact.notes,
    createdBy: contact.created_by,
    createdAt: contact.created_at,
    updatedAt: contact.updated_at,
    interactions: (interactions || []).map((i) => ({
      id: i.id,
      type: i.type,
      occurredAt: i.occurred_at,
      location: i.location,
      exhibitionName: i.exhibition_name,
      originalNotes: i.original_notes,
      aiSummary: i.ai_summary,
      createdByName: null,
    })),
    buyerRequirements: (buyerReqs || []).map((b) => ({
      id: b.id,
      productName: b.product_name,
      specifications: b.specifications,
      packaging: b.packaging,
      quantityValue: b.quantity_value ? Number(b.quantity_value) : null,
      quantityUnit: b.quantity_unit,
      frequency: b.frequency,
      privateLabel: b.private_label || false,
      targetPriceValue: b.target_price_value ? Number(b.target_price_value) : null,
      targetPriceCurrency: b.target_price_currency,
      commercialRequest: b.commercial_request,
      missingInformation: b.missing_information,
    })),
    tasks: (tasks || []).map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      dueAt: t.due_at,
      priority: t.priority,
      status: t.status,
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

export interface UpdateContactPayload {
  fullName?: string;
  jobTitle?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  countryCode?: string | null;
  city?: string | null;
  leadSource?: string;
  status?: string;
  notes?: string | null;
  assignedTo?: string | null;
}

/**
 * 3. Update contact enforcing Confirmed Option B permissions:
 * - Active employee can edit ONLY if assigned_to == callerUserId
 * - Manager / Admin can edit any contact in the organization.
 */
export async function updateContact(
  organizationId: string,
  callerUserId: string,
  callerRole: Role,
  contactId: string,
  updates: UpdateContactPayload
): Promise<void> {
  const supabase = await createClient();

  // 1. Fetch current contact state to verify ownership
  const { data: existing, error: fetchErr } = await supabase
    .from("contacts")
    .select("id, assigned_to")
    .eq("id", contactId)
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Contact not found or inaccessible");
  }

  // 2. Check Option B authorization
  const isAllowed = canEditContact({
    assignedToUserId: existing.assigned_to,
    callerUserId,
    callerRole,
  });

  if (!isAllowed) {
    throw new ForbiddenError(
      "Permission Denied (Option B): Employees can edit only contacts assigned to them."
    );
  }

  // 3. Employee cannot reassign contacts to others
  let assignedTo = updates.assignedTo;
  if (callerRole === "employee" && updates.assignedTo && updates.assignedTo !== callerUserId) {
    throw new ForbiddenError("Employees cannot reassign contacts to other team members");
  }
  if (callerRole === "employee" && assignedTo === undefined) {
    assignedTo = existing.assigned_to;
  }

  // 4. Update contact record
  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.fullName !== undefined) updateFields.full_name = updates.fullName.trim();
  if (updates.jobTitle !== undefined) updateFields.job_title = updates.jobTitle;
  if (updates.email !== undefined) updateFields.email = updates.email || null;
  if (updates.phone !== undefined) updateFields.phone = updates.phone || null;
  if (updates.website !== undefined) updateFields.website = updates.website || null;
  if (updates.countryCode !== undefined) updateFields.country_code = updates.countryCode ? updates.countryCode.slice(0, 2).toUpperCase() : null;
  if (updates.city !== undefined) updateFields.city = updates.city;
  if (updates.leadSource !== undefined) updateFields.lead_source = updates.leadSource;
  if (updates.status !== undefined) updateFields.status = updates.status;
  if (updates.notes !== undefined) updateFields.notes = updates.notes;
  if (callerRole !== "employee" && updates.assignedTo !== undefined) {
    updateFields.assigned_to = updates.assignedTo;
  }

  const { error } = await supabase
    .from("contacts")
    .update(updateFields)
    .eq("id", contactId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(error.message || "Failed to update contact");
  }
}

/**
 * 4. Archive (Soft-delete) contact. Only Admins and Managers allowed.
 */
export async function archiveContact(
  organizationId: string,
  callerRole: Role,
  contactId: string
): Promise<void> {
  if (!canDeleteContact(callerRole)) {
    throw new ForbiddenError("Only Managers and Administrators can archive contacts");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("contacts")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", contactId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(error.message || "Failed to archive contact");
  }
}
