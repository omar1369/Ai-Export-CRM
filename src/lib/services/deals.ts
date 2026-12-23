import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { DEAL_STAGES, DealStage, STAGE_LABELS } from "@/lib/validation/deal";

export interface DealItem {
  id: string;
  organizationId: string;
  name: string;
  stage: DealStage;
  stageLabel: string;
  expectedValue: number | null;
  currencyCode: string;
  expectedCloseDate: string | null;
  description: string | null;
  lostReason: string | null;
  externalCompanyId: string | null;
  companyName: string | null;
  ownerUserId: string;
  ownerName: string | null;
  createdBy: string;
  creatorName: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  contactsCount: number;
  contactNames: string[];
  latestQuoteTotal?: number | null;
  latestQuoteCurrency?: string | null;
  latestQuoteNumber?: string | null;
  latestQuoteStatus?: string | null;
}

const QUOTE_STATUS_PRIORITY: Record<string, number> = {
  accepted: 5,
  sent: 4,
  approved: 3,
  pending_approval: 2,
  draft: 1,
};

export interface DealLatestQuoteSummary {
  quoteNumber: string;
  status: string;
  currencyCode: string;
  total: number;
}

/**
 * Fetches the most relevant active quotation total for each deal ID.
 * Prioritizes accepted > sent > approved > pending_approval > draft, then latest update.
 * Never sums across different currencies.
 */
async function getLatestQuoteSummariesForDeals(
  orgId: string,
  dealIds: string[]
): Promise<Map<string, DealLatestQuoteSummary>> {
  const result = new Map<string, DealLatestQuoteSummary>();
  if (dealIds.length === 0) return result;

  try {
    const supabase = await createClient();
    const { data: quotes } = await supabase
      .from("quotations")
      .select("id, deal_id, quote_number, status, current_version, currency_code, updated_at")
      .eq("organization_id", orgId)
      .in("deal_id", dealIds);

    if (!quotes || quotes.length === 0) return result;

    // Select one winning quote per deal
    const chosenByDeal = new Map<string, Record<string, unknown>>();
    for (const q of quotes as Array<Record<string, unknown>>) {
      const status = String(q.status || "");
      const rank = QUOTE_STATUS_PRIORITY[status] || 0;
      if (rank === 0) continue; // ignore rejected/expired/superseded when active quotes exist

      const dealId = String(q.deal_id);
      const prev = chosenByDeal.get(dealId);
      if (!prev) {
        chosenByDeal.set(dealId, q);
        continue;
      }
      const prevRank = QUOTE_STATUS_PRIORITY[String(prev.status || "")] || 0;
      const qTime = new Date(String(q.updated_at || 0)).getTime();
      const prevTime = new Date(String(prev.updated_at || 0)).getTime();
      if (rank > prevRank || (rank === prevRank && qTime > prevTime)) {
        chosenByDeal.set(dealId, q);
      }
    }

    const chosenQuotes = Array.from(chosenByDeal.values());
    if (chosenQuotes.length === 0) return result;

    const chosenIds = chosenQuotes.map((q) => String(q.id));
    const [{ data: alts }, { data: lines }, { data: charges }] = await Promise.all([
      supabase
        .from("quotation_alternatives")
        .select("id, quotation_id, version_number, is_selected_by_buyer, sort_order")
        .eq("organization_id", orgId)
        .in("quotation_id", chosenIds),
      supabase
        .from("quotation_line_items")
        .select("alternative_id, version_number, line_total")
        .eq("organization_id", orgId)
        .in("quotation_id", chosenIds),
      supabase
        .from("quotation_charges")
        .select("alternative_id, version_number, handling_status, amount")
        .eq("organization_id", orgId)
        .in("quotation_id", chosenIds),
    ]);

    for (const q of chosenQuotes) {
      const qId = String(q.id);
      const ver = Number(q.current_version) || 1;
      const qAlts = ((alts || []) as Array<Record<string, unknown>>)
        .filter((a) => String(a.quotation_id) === qId && Number(a.version_number) === ver)
        .sort((a, b) => {
          if (Boolean(a.is_selected_by_buyer) !== Boolean(b.is_selected_by_buyer)) {
            return a.is_selected_by_buyer ? -1 : 1;
          }
          return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0);
        });

      const primaryAlt = qAlts[0];
      if (!primaryAlt) continue;

      const altId = String(primaryAlt.id);
      const linesSum = ((lines || []) as Array<Record<string, unknown>>)
        .filter((l) => String(l.alternative_id) === altId && Number(l.version_number) === ver)
        .reduce((acc, l) => acc + (Number(l.line_total) || 0), 0);

      const chargesSum = ((charges || []) as Array<Record<string, unknown>>)
        .filter(
          (c) =>
            String(c.alternative_id) === altId &&
            Number(c.version_number) === ver &&
            String(c.handling_status) === "separate"
        )
        .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);

      result.set(String(q.deal_id), {
        quoteNumber: String(q.quote_number),
        status: String(q.status),
        currencyCode: String(q.currency_code || "USD"),
        total: Math.round((linesSum + chargesSum) * 100) / 100,
      });
    }
  } catch {
    // Gracefully degrade if quote tables are unavailable in partial mocks
  }

  return result;
}

export interface DealContactItem {
  contactId: string;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  relationshipLabel: string;
}

export interface DealStageHistoryItem {
  id: string;
  dealId: string;
  previousStage: DealStage | null;
  newStage: DealStage;
  previousStageLabel: string | null;
  newStageLabel: string;
  changedBy: string;
  changerName: string | null;
  reason: string | null;
  createdAt: string;
}

export interface DealTaskItem {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string | null;
  assignedTo: string;
  assigneeName: string | null;
}

export interface DealBuyerRequirementItem {
  id: string;
  contactId: string;
  productName: string;
  specifications: string | null;
  quantityValue: number | null;
  quantityUnit: string | null;
  targetPriceValue: number | null;
  targetPriceCurrency: string | null;
  commercialRequest: string | null;
  createdAt: string;
}

export interface DealDetail extends DealItem {
  contacts: DealContactItem[];
  stageHistory: DealStageHistoryItem[];
  tasks: DealTaskItem[];
  buyerRequirements: DealBuyerRequirementItem[];
}

export interface StageColumnData {
  stage: DealStage;
  label: string;
  deals: DealItem[];
  count: number;
  totalValue: number;
}

export interface PipelineBoardData {
  stages: Record<DealStage, StageColumnData>;
  totalDeals: number;
  totalValue: number;
}

export interface DealFilterOptions {
  stage?: DealStage | "all";
  ownerUserId?: string;
  companyId?: string;
  contactId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateDealInput {
  name: string;
  stage?: DealStage;
  external_company_id?: string | null;
  contact_ids?: string[];
  owner_user_id?: string;
  expected_value?: number | null;
  currency_code?: string;
  expected_close_date?: string | null;
  description?: string | null;
}

export interface UpdateDealInput {
  name?: string;
  external_company_id?: string | null;
  contact_ids?: string[];
  owner_user_id?: string;
  expected_value?: number | null;
  currency_code?: string;
  expected_close_date?: string | null;
  description?: string | null;
  lost_reason?: string | null;
}

export interface ChangeDealStageInput {
  new_stage: DealStage;
  reason?: string | null;
  lost_reason?: string | null;
}

/**
 * List deals within the organization with optional filtering and pagination.
 */
export async function listDeals(
  orgId: string,
  options: DealFilterOptions = {}
): Promise<{ deals: DealItem[]; total: number; totalPages: number; currentPage: number }> {
  const supabase = await createClient();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 25));
  const offset = (page - 1) * limit;

  let query = supabase
    .from("deals")
    .select(
      `
      id,
      organization_id,
      name,
      stage,
      expected_value,
      currency_code,
      expected_close_date,
      description,
      lost_reason,
      external_company_id,
      owner_user_id,
      created_by,
      created_at,
      updated_at,
      closed_at,
      external_companies (
        id,
        name
      ),
      owner:profiles!deals_owner_user_id_fkey (
        id,
        full_name
      ),
      creator:profiles!deals_created_by_fkey (
        id,
        full_name
      ),
      deal_contacts (
        contact_id,
        relationship_label,
        contacts (
          id,
          full_name
        )
      )
    `,
      { count: "exact" }
    )
    .eq("organization_id", orgId);

  if (options.stage && options.stage !== "all") {
    query = query.eq("stage", options.stage);
  }

  if (options.ownerUserId) {
    query = query.eq("owner_user_id", options.ownerUserId);
  }

  if (options.companyId) {
    query = query.eq("external_company_id", options.companyId);
  }

  if (options.search && options.search.trim()) {
    const s = options.search.trim();
    query = query.ilike("name", `%${s}%`);
  }

  query = query
    .order("expected_close_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  query = query.range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Failed to list deals: ${error.message}`);
  }

  const rawDeals = (data || []) as unknown as Array<Record<string, unknown>>;
  const rawDealsIds = rawDeals.map((d) => String(d.id));
  const quoteMap = await getLatestQuoteSummariesForDeals(orgId, rawDealsIds);

  const deals: DealItem[] = rawDeals.map((d) => {
    const company = d.external_companies as { id?: string; name?: string } | null;
    const owner = d.owner as { id?: string; full_name?: string } | null;
    const creator = d.creator as { id?: string; full_name?: string } | null;
    const dealContacts = (d.deal_contacts || []) as Array<{
      contact_id: string;
      contacts?: { id?: string; full_name?: string } | null;
    }>;

    const contactNames = dealContacts
      .map((dc) => dc.contacts?.full_name)
      .filter((name): name is string => Boolean(name));

    const stageKey = d.stage as DealStage;
    const latestQuote = quoteMap.get(String(d.id));

    return {
      id: String(d.id),
      organizationId: String(d.organization_id),
      name: String(d.name),
      stage: stageKey,
      stageLabel: STAGE_LABELS[stageKey] || stageKey,
      expectedValue: d.expected_value !== null ? Number(d.expected_value) : null,
      currencyCode: String(d.currency_code || "USD"),
      expectedCloseDate: d.expected_close_date ? String(d.expected_close_date) : null,
      description: d.description ? String(d.description) : null,
      lostReason: d.lost_reason ? String(d.lost_reason) : null,
      externalCompanyId: d.external_company_id ? String(d.external_company_id) : null,
      companyName: company?.name || null,
      ownerUserId: String(d.owner_user_id),
      ownerName: owner?.full_name || null,
      createdBy: String(d.created_by),
      creatorName: creator?.full_name || null,
      createdAt: String(d.created_at),
      updatedAt: String(d.updated_at),
      closedAt: d.closed_at ? String(d.closed_at) : null,
      contactsCount: dealContacts.length,
      contactNames,
      latestQuoteTotal: latestQuote?.total ?? null,
      latestQuoteCurrency: latestQuote?.currencyCode ?? null,
      latestQuoteNumber: latestQuote?.quoteNumber ?? null,
      latestQuoteStatus: latestQuote?.status ?? null,
    };
  });

  const total = count || 0;
  return {
    deals,
    total,
    totalPages: Math.ceil(total / limit) || 1,
    currentPage: page,
  };
}

/**
 * Returns pipeline board data grouped by all 7 approved stages.
 * Ensures every approved stage column is present, even when empty.
 */
export async function getPipelineBoard(
  orgId: string,
  options: { ownerUserId?: string; search?: string } = {}
): Promise<PipelineBoardData> {
  const supabase = await createClient();

  let query = supabase
    .from("deals")
    .select(
      `
      id,
      organization_id,
      name,
      stage,
      expected_value,
      currency_code,
      expected_close_date,
      description,
      lost_reason,
      external_company_id,
      owner_user_id,
      created_by,
      created_at,
      updated_at,
      closed_at,
      external_companies (
        id,
        name
      ),
      owner:profiles!deals_owner_user_id_fkey (
        id,
        full_name
      ),
      deal_contacts (
        contact_id,
        contacts (
          id,
          full_name
        )
      )
    `
    )
    .eq("organization_id", orgId);

  if (options.ownerUserId) {
    query = query.eq("owner_user_id", options.ownerUserId);
  }

  if (options.search && options.search.trim()) {
    query = query.ilike("name", `%${options.search.trim()}%`);
  }

  query = query
    .order("expected_close_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to load pipeline board: ${error.message}`);
  }

  // Initialize stage columns for all seven approved stages
  const stagesRecord: Record<DealStage, StageColumnData> = {
    new_contact: { stage: "new_contact", label: STAGE_LABELS.new_contact, deals: [], count: 0, totalValue: 0 },
    qualified: { stage: "qualified", label: STAGE_LABELS.qualified, deals: [], count: 0, totalValue: 0 },
    quotation_requested: { stage: "quotation_requested", label: STAGE_LABELS.quotation_requested, deals: [], count: 0, totalValue: 0 },
    quotation_sent: { stage: "quotation_sent", label: STAGE_LABELS.quotation_sent, deals: [], count: 0, totalValue: 0 },
    negotiation: { stage: "negotiation", label: STAGE_LABELS.negotiation, deals: [], count: 0, totalValue: 0 },
    won: { stage: "won", label: STAGE_LABELS.won, deals: [], count: 0, totalValue: 0 },
    lost: { stage: "lost", label: STAGE_LABELS.lost, deals: [], count: 0, totalValue: 0 },
  };

  let totalDeals = 0;
  let totalPipelineValue = 0;

  const rawDeals = (data || []) as unknown as Array<Record<string, unknown>>;
  const boardQuoteMap = await getLatestQuoteSummariesForDeals(
    orgId,
    rawDeals.map((d) => String(d.id))
  );

  for (const d of rawDeals) {
    const rawStage = String(d.stage) as DealStage;
    if (!DEAL_STAGES.includes(rawStage)) continue;

    const company = d.external_companies as { id?: string; name?: string } | null;
    const owner = d.owner as { id?: string; full_name?: string } | null;
    const dealContacts = (d.deal_contacts || []) as Array<{
      contact_id: string;
      contacts?: { id?: string; full_name?: string } | null;
    }>;

    const contactNames = dealContacts
      .map((dc) => dc.contacts?.full_name)
      .filter((name): name is string => Boolean(name));

    const latestQuote = boardQuoteMap.get(String(d.id));

    const dealItem: DealItem = {
      id: String(d.id),
      organizationId: String(d.organization_id),
      name: String(d.name),
      stage: rawStage,
      stageLabel: STAGE_LABELS[rawStage],
      expectedValue: d.expected_value !== null ? Number(d.expected_value) : null,
      currencyCode: String(d.currency_code || "USD"),
      expectedCloseDate: d.expected_close_date ? String(d.expected_close_date) : null,
      description: d.description ? String(d.description) : null,
      lostReason: d.lost_reason ? String(d.lost_reason) : null,
      externalCompanyId: d.external_company_id ? String(d.external_company_id) : null,
      companyName: company?.name || null,
      ownerUserId: String(d.owner_user_id),
      ownerName: owner?.full_name || null,
      createdBy: String(d.created_by),
      creatorName: null,
      createdAt: String(d.created_at),
      updatedAt: String(d.updated_at),
      closedAt: d.closed_at ? String(d.closed_at) : null,
      contactsCount: dealContacts.length,
      contactNames,
      latestQuoteTotal: latestQuote?.total ?? null,
      latestQuoteCurrency: latestQuote?.currencyCode ?? null,
      latestQuoteNumber: latestQuote?.quoteNumber ?? null,
      latestQuoteStatus: latestQuote?.status ?? null,
    };

    stagesRecord[rawStage].deals.push(dealItem);
    stagesRecord[rawStage].count += 1;
    if (dealItem.expectedValue !== null) {
      stagesRecord[rawStage].totalValue += dealItem.expectedValue;
      totalPipelineValue += dealItem.expectedValue;
    }
    totalDeals += 1;
  }

  return {
    stages: stagesRecord,
    totalDeals,
    totalValue: totalPipelineValue,
  };
}

/**
 * Get detailed information for a single deal including contacts, stage history, tasks, and requirements.
 */
export async function getDealById(orgId: string, dealId: string): Promise<DealDetail> {
  const supabase = await createClient();

  // 1. Fetch deal record
  const { data: dealData, error: dealError } = await supabase
    .from("deals")
    .select(
      `
      id,
      organization_id,
      name,
      stage,
      expected_value,
      currency_code,
      expected_close_date,
      description,
      lost_reason,
      external_company_id,
      owner_user_id,
      created_by,
      created_at,
      updated_at,
      closed_at,
      external_companies (
        id,
        name
      ),
      owner:profiles!deals_owner_user_id_fkey (
        id,
        full_name
      ),
      creator:profiles!deals_created_by_fkey (
        id,
        full_name
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("id", dealId)
    .single();

  if (dealError || !dealData) {
    throw new Error("Deal not found or inaccessible");
  }

  const d = dealData as unknown as Record<string, unknown>;
  const company = d.external_companies as { id?: string; name?: string } | null;
  const owner = d.owner as { id?: string; full_name?: string } | null;
  const creator = d.creator as { id?: string; full_name?: string } | null;
  const stageKey = d.stage as DealStage;

  // 2. Fetch linked contacts
  const { data: contactsData } = await supabase
    .from("deal_contacts")
    .select(
      `
      contact_id,
      relationship_label,
      contacts (
        id,
        full_name,
        job_title,
        email,
        phone
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("deal_id", dealId);

  const rawContacts = (contactsData || []) as unknown as Array<{
    contact_id: string;
    relationship_label: string;
    contacts?: {
      id?: string;
      full_name?: string;
      job_title?: string | null;
      email?: string | null;
      phone?: string | null;
    } | null;
  }>;

  const contacts: DealContactItem[] = rawContacts.map((c) => ({
    contactId: String(c.contact_id),
    fullName: c.contacts?.full_name || "Unknown Contact",
    jobTitle: c.contacts?.job_title || null,
    email: c.contacts?.email || null,
    phone: c.contacts?.phone || null,
    relationshipLabel: c.relationship_label || "primary_contact",
  }));

  // 3. Fetch stage history (append-only timeline)
  const { data: historyData } = await supabase
    .from("deal_stage_history")
    .select(
      `
      id,
      deal_id,
      previous_stage,
      new_stage,
      changed_by,
      reason,
      created_at,
      changer:profiles!deal_stage_history_changed_by_fkey (
        id,
        full_name
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("deal_id", dealId)
    .order("created_at", { ascending: false });

  const rawHistory = (historyData || []) as unknown as Array<{
    id: string;
    deal_id: string;
    previous_stage: string | null;
    new_stage: string;
    changed_by: string;
    reason: string | null;
    created_at: string;
    changer?: { id?: string; full_name?: string } | null;
  }>;

  const stageHistory: DealStageHistoryItem[] = rawHistory.map((h) => {
    const prevStage = (h.previous_stage as DealStage) || null;
    const newStg = h.new_stage as DealStage;
    return {
      id: String(h.id),
      dealId: String(h.deal_id),
      previousStage: prevStage,
      newStage: newStg,
      previousStageLabel: prevStage ? STAGE_LABELS[prevStage] || prevStage : null,
      newStageLabel: STAGE_LABELS[newStg] || newStg,
      changedBy: String(h.changed_by),
      changerName: h.changer?.full_name || null,
      reason: h.reason ? String(h.reason) : null,
      createdAt: String(h.created_at),
    };
  });

  // 4. Fetch linked tasks
  const { data: tasksData } = await supabase
    .from("tasks")
    .select(
      `
      id,
      title,
      status,
      priority,
      due_at,
      assigned_to,
      assignee:profiles!tasks_assigned_to_fkey (
        id,
        full_name
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("deal_id", dealId)
    .order("due_at", { ascending: true, nullsFirst: false });

  const rawTasks = (tasksData || []) as unknown as Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    due_at: string | null;
    assigned_to: string;
    assignee?: { id?: string; full_name?: string } | null;
  }>;

  const tasks: DealTaskItem[] = rawTasks.map((t) => ({
    id: String(t.id),
    title: String(t.title),
    status: String(t.status),
    priority: String(t.priority),
    dueAt: t.due_at ? String(t.due_at) : null,
    assignedTo: String(t.assigned_to),
    assigneeName: t.assignee?.full_name || null,
  }));

  // 5. Fetch buyer requirements for linked contacts
  let buyerRequirements: DealBuyerRequirementItem[] = [];
  const contactIds = contacts.map((c) => c.contactId);
  if (contactIds.length > 0) {
    const { data: reqsData } = await supabase
      .from("buyer_requirements")
      .select(
        `
        id,
        contact_id,
        product_name,
        specifications,
        quantity_value,
        quantity_unit,
        target_price_value,
        target_price_currency,
        commercial_request,
        created_at
      `
      )
      .eq("organization_id", orgId)
      .in("contact_id", contactIds)
      .order("created_at", { ascending: false });

    const rawReqs = (reqsData || []) as unknown as Array<{
      id: string;
      contact_id: string;
      product_name: string;
      specifications: string | null;
      quantity_value: number | null;
      quantity_unit: string | null;
      target_price_value: number | null;
      target_price_currency: string | null;
      commercial_request: string | null;
      created_at: string;
    }>;

    buyerRequirements = rawReqs.map((r) => ({
      id: String(r.id),
      contactId: String(r.contact_id),
      productName: String(r.product_name),
      specifications: r.specifications ? String(r.specifications) : null,
      quantityValue: r.quantity_value !== null ? Number(r.quantity_value) : null,
      quantityUnit: r.quantity_unit ? String(r.quantity_unit) : null,
      targetPriceValue: r.target_price_value !== null ? Number(r.target_price_value) : null,
      targetPriceCurrency: r.target_price_currency ? String(r.target_price_currency) : null,
      commercialRequest: r.commercial_request ? String(r.commercial_request) : null,
      createdAt: String(r.created_at),
    }));
  }

  const detailQuoteMap = await getLatestQuoteSummariesForDeals(orgId, [String(d.id)]);
  const detailLatestQuote = detailQuoteMap.get(String(d.id));

  return {
    id: String(d.id),
    organizationId: String(d.organization_id),
    name: String(d.name),
    stage: stageKey,
    stageLabel: STAGE_LABELS[stageKey] || stageKey,
    expectedValue: d.expected_value !== null ? Number(d.expected_value) : null,
    currencyCode: String(d.currency_code || "USD"),
    expectedCloseDate: d.expected_close_date ? String(d.expected_close_date) : null,
    description: d.description ? String(d.description) : null,
    lostReason: d.lost_reason ? String(d.lost_reason) : null,
    externalCompanyId: d.external_company_id ? String(d.external_company_id) : null,
    companyName: company?.name || null,
    ownerUserId: String(d.owner_user_id),
    ownerName: owner?.full_name || null,
    createdBy: String(d.created_by),
    creatorName: creator?.full_name || null,
    createdAt: String(d.created_at),
    updatedAt: String(d.updated_at),
    closedAt: d.closed_at ? String(d.closed_at) : null,
    contactsCount: contacts.length,
    contactNames: contacts.map((c) => c.fullName),
    latestQuoteTotal: detailLatestQuote?.total ?? null,
    latestQuoteCurrency: detailLatestQuote?.currencyCode ?? null,
    latestQuoteNumber: detailLatestQuote?.quoteNumber ?? null,
    latestQuoteStatus: detailLatestQuote?.status ?? null,
    contacts,
    stageHistory,
    tasks,
    buyerRequirements,
  };
}

/**
 * Creates a new deal and records the initial stage history entry.
 */
export async function createDeal(
  orgId: string,
  userId: string,
  userRole: Role,
  input: CreateDealInput
): Promise<DealDetail> {
  const supabase = await createClient();

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const ownerUserId = isManagerOrAdmin && input.owner_user_id ? input.owner_user_id : userId;
  const initialStage: DealStage = input.stage && DEAL_STAGES.includes(input.stage) ? input.stage : "new_contact";

  const { data: newDeal, error: dealError } = await supabase
    .from("deals")
    .insert({
      organization_id: orgId,
      created_by: userId,
      owner_user_id: ownerUserId,
      name: input.name.trim(),
      stage: initialStage,
      external_company_id: input.external_company_id || null,
      expected_value: input.expected_value ?? null,
      currency_code: input.currency_code?.trim().toUpperCase() || "USD",
      expected_close_date: input.expected_close_date || null,
      description: input.description?.trim() || null,
    })
    .select("id")
    .single();

  if (dealError || !newDeal) {
    throw new Error(`Failed to create deal: ${dealError?.message || "Unknown error"}`);
  }

  const dealId = String(newDeal.id);

  // Link contacts if provided
  if (input.contact_ids && input.contact_ids.length > 0) {
    const contactsToInsert = input.contact_ids.map((contactId, index) => ({
      organization_id: orgId,
      deal_id: dealId,
      contact_id: contactId,
      relationship_label: index === 0 ? "primary_contact" : "secondary_contact",
    }));

    await supabase.from("deal_contacts").insert(contactsToInsert);
  }

  // Append initial stage audit history entry
  await supabase.from("deal_stage_history").insert({
    organization_id: orgId,
    deal_id: dealId,
    previous_stage: null,
    new_stage: initialStage,
    changed_by: userId,
    reason: "Deal created",
  });

  return getDealById(orgId, dealId);
}

/**
 * Updates deal metadata and/or associated contacts.
 * Checks that the caller is deal owner, creator, or a manager/admin.
 */
export async function updateDeal(
  orgId: string,
  userId: string,
  userRole: Role,
  dealId: string,
  input: UpdateDealInput
): Promise<DealDetail> {
  const existing = await getDealById(orgId, dealId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId;
  const isCreator = existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner && !isCreator) {
    throw new ForbiddenError("You can only modify deals assigned to you or managed by your role.");
  }

  // Employee reassign restriction
  if (input.owner_user_id && input.owner_user_id !== existing.ownerUserId && !isManagerOrAdmin && !isCreator) {
    throw new ForbiddenError("Only managers or the deal creator can reassign this deal to another member.");
  }

  const supabase = await createClient();
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.external_company_id !== undefined) updates.external_company_id = input.external_company_id;
  if (input.owner_user_id !== undefined) updates.owner_user_id = input.owner_user_id;
  if (input.expected_value !== undefined) updates.expected_value = input.expected_value;
  if (input.currency_code !== undefined) updates.currency_code = input.currency_code.trim().toUpperCase();
  if (input.expected_close_date !== undefined) updates.expected_close_date = input.expected_close_date;
  if (input.description !== undefined) updates.description = input.description?.trim() || null;
  if (input.lost_reason !== undefined) updates.lost_reason = input.lost_reason?.trim() || null;

  const { error: updateError } = await supabase
    .from("deals")
    .update(updates)
    .eq("organization_id", orgId)
    .eq("id", dealId);

  if (updateError) {
    throw new Error(`Failed to update deal: ${updateError.message}`);
  }

  // Synchronize contacts if provided
  if (input.contact_ids !== undefined) {
    // Delete existing contact links
    await supabase.from("deal_contacts").delete().eq("organization_id", orgId).eq("deal_id", dealId);

    if (input.contact_ids.length > 0) {
      const contactsToInsert = input.contact_ids.map((contactId, index) => ({
        organization_id: orgId,
        deal_id: dealId,
        contact_id: contactId,
        relationship_label: index === 0 ? "primary_contact" : "secondary_contact",
      }));
      await supabase.from("deal_contacts").insert(contactsToInsert);
    }
  }

  return getDealById(orgId, dealId);
}

/**
 * Manually changes the deal stage.
 * STRICT RULE: AI must NEVER trigger this. Only human user actions persist stage changes.
 * Appends an audit record to deal_stage_history with actor, timestamp, previous stage, new stage, and reason.
 */
export async function changeDealStage(
  orgId: string,
  userId: string,
  userRole: Role,
  dealId: string,
  input: ChangeDealStageInput
): Promise<DealDetail> {
  const existing = await getDealById(orgId, dealId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId;
  const isCreator = existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner && !isCreator) {
    throw new ForbiddenError("You can only change stages on deals assigned to you or managed by your role.");
  }

  if (existing.stage === input.new_stage) {
    return existing; // No-op if stage is identical
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  // 1. Prepare stage update
  const updates: Record<string, unknown> = {
    stage: input.new_stage,
    updated_at: now,
  };

  if (input.new_stage === "won" || input.new_stage === "lost") {
    updates.closed_at = now;
    if (input.new_stage === "lost") {
      updates.lost_reason = input.lost_reason?.trim() || input.reason?.trim() || null;
    }
  } else {
    // If moving back to an open stage from won/lost, clear closed_at and lost_reason
    updates.closed_at = null;
    updates.lost_reason = null;
  }

  const { error: dealUpdateError } = await supabase
    .from("deals")
    .update(updates)
    .eq("organization_id", orgId)
    .eq("id", dealId);

  if (dealUpdateError) {
    throw new Error(`Failed to change deal stage: ${dealUpdateError.message}`);
  }

  // 2. Append to append-only deal_stage_history audit trail
  const { error: historyError } = await supabase.from("deal_stage_history").insert({
    organization_id: orgId,
    deal_id: dealId,
    previous_stage: existing.stage,
    new_stage: input.new_stage,
    changed_by: userId,
    reason: input.reason?.trim() || null,
  });

  if (historyError) {
    throw new Error(`Failed to record deal stage history: ${historyError.message}`);
  }

  return getDealById(orgId, dealId);
}

/**
 * Deletes a deal. Permitted only for deal owner, creator, or managers/admins.
 */
export async function deleteDeal(
  orgId: string,
  userId: string,
  userRole: Role,
  dealId: string
): Promise<void> {
  const existing = await getDealById(orgId, dealId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isOwner = existing.ownerUserId === userId;
  const isCreator = existing.createdBy === userId;

  if (!isManagerOrAdmin && !isOwner && !isCreator) {
    throw new ForbiddenError("You can only delete deals assigned to you or managed by your role.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("deals")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", dealId);

  if (error) {
    throw new Error(`Failed to delete deal: ${error.message}`);
  }
}
