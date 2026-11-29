import { createClient } from "@/lib/supabase/server";

export interface CompanyListOptions {
  search?: string;
  countryCode?: string;
  page?: number;
  limit?: number;
}

export interface CompanyListItem {
  id: string;
  name: string;
  website: string | null;
  countryCode: string | null;
  city: string | null;
  industry: string | null;
  contactsCount: number;
  createdAt: string;
}

export interface CompanyDetail {
  id: string;
  organizationId: string;
  name: string;
  website: string | null;
  countryCode: string | null;
  city: string | null;
  industry: string | null;
  createdAt: string;
  updatedAt: string;
  contacts: Array<{
    id: string;
    fullName: string;
    jobTitle: string | null;
    email: string | null;
    phone: string | null;
    status: string;
    assignedTo: string | null;
  }>;
  interactions: Array<{
    id: string;
    contactId: string;
    contactName: string | null;
    type: string;
    occurredAt: string;
    originalNotes: string;
    aiSummary: string | null;
  }>;
}

/**
 * 1. List external companies in active organization.
 */
export async function listCompanies(
  organizationId: string,
  options: CompanyListOptions = {}
): Promise<{
  companies: CompanyListItem[];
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
    .from("external_companies")
    .select(
      `
      id,
      name,
      website,
      country_code,
      city,
      industry,
      created_at,
      contacts (
        id
      )
    `,
      { count: "exact" }
    )
    .eq("organization_id", organizationId)
    .is("archived_at", null);

  if (options.countryCode) {
    query = query.eq("country_code", options.countryCode.toUpperCase());
  }

  if (options.search && options.search.trim().length > 0) {
    const term = `%${options.search.trim().toLowerCase()}%`;
    query = query.or(`name.ilike.${term},city.ilike.${term}`);
  }

  const { data, count, error } = await query
    .order("name", { ascending: true })
    .range(offset, offset + limit - 1);

  if (error || !data) {
    return { companies: [], total: 0, page, limit, totalPages: 0 };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const companies: CompanyListItem[] = (data as any[]).map((row) => ({
    id: row.id,
    name: row.name,
    website: row.website,
    countryCode: row.country_code,
    city: row.city,
    industry: row.industry,
    contactsCount: Array.isArray(row.contacts) ? row.contacts.length : 0,
    createdAt: row.created_at,
  }));

  const total = count || 0;
  const totalPages = Math.ceil(total / limit);

  return {
    companies,
    total,
    page,
    limit,
    totalPages,
  };
}

/**
 * 2. Get company details by ID with linked contacts and interactions.
 */
export async function getCompanyById(
  organizationId: string,
  companyId: string
): Promise<CompanyDetail | null> {
  const supabase = await createClient();

  const { data: company, error } = await supabase
    .from("external_companies")
    .select("*")
    .eq("id", companyId)
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    .maybeSingle();

  if (error || !company) {
    return null;
  }

  // Fetch linked contacts
  const { data: contacts } = await supabase
    .from("contacts")
    .select("id, full_name, job_title, email, phone, status, assigned_to")
    .eq("external_company_id", companyId)
    .eq("organization_id", organizationId)
    .is("archived_at", null)
    .order("full_name", { ascending: true });

  // Fetch linked interactions
  const { data: interactions } = await supabase
    .from("interactions")
    .select("id, contact_id, type, occurred_at, original_notes, ai_summary, contacts(full_name)")
    .eq("external_company_id", companyId)
    .eq("organization_id", organizationId)
    .order("occurred_at", { ascending: false });

  return {
    id: company.id,
    organizationId: company.organization_id,
    name: company.name,
    website: company.website,
    countryCode: company.country_code,
    city: company.city,
    industry: company.industry,
    createdAt: company.created_at,
    updatedAt: company.updated_at,
    contacts: (contacts || []).map((c) => ({
      id: c.id,
      fullName: c.full_name,
      jobTitle: c.job_title,
      email: c.email,
      phone: c.phone,
      status: c.status,
      assignedTo: c.assigned_to,
    })),
    interactions: (interactions || []).map((i) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const contactObj = i.contacts as any;
      return {
        id: i.id,
        contactId: i.contact_id,
        contactName: contactObj?.full_name || null,
        type: i.type,
        occurredAt: i.occurred_at,
        originalNotes: i.original_notes,
        aiSummary: i.ai_summary,
      };
    }),
  };
}

export interface UpdateCompanyPayload {
  name?: string;
  website?: string | null;
  countryCode?: string | null;
  city?: string | null;
  industry?: string | null;
}

/**
 * 3. Update external company details.
 */
export async function updateCompany(
  organizationId: string,
  companyId: string,
  payload: UpdateCompanyPayload
): Promise<void> {
  const supabase = await createClient();

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.website !== undefined) updates.website = payload.website;
  if (payload.countryCode !== undefined) updates.country_code = payload.countryCode ? payload.countryCode.slice(0, 2).toUpperCase() : null;
  if (payload.city !== undefined) updates.city = payload.city;
  if (payload.industry !== undefined) updates.industry = payload.industry;

  const { error } = await supabase
    .from("external_companies")
    .update(updates)
    .eq("id", companyId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(error.message || "Failed to update company");
  }
}
