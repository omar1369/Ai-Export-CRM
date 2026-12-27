import { createClient } from "@/lib/supabase/server";
import {
  Role,
  MemberPermissions,
  ForbiddenError,
  canViewInternalCosts,
  canApproveQuotations,
} from "@/lib/auth/authorization";
import {
  AlternativeTotalsSummary,
  calculateAlternativeSummary,
  calculateLineItemTotals,
} from "@/lib/pricing/quotation-math";
import { getOrganizationSettings } from "@/lib/services/settings";
import { generateGroundedEmailDraftWithGemini } from "@/lib/ai/gemini";
import { getApprovedKnowledgeForAi } from "@/lib/services/knowledge";
import {
  ChargeHandlingStatus,
  QUOTATION_STATUS_LABELS,
  QuotationChargeType,
  QuotationStatus,
  SaveQuotationInput,
} from "@/lib/validation/quotations";

export interface PriceListItemRecord {
  id: string;
  priceListId: string;
  knowledgeItemId: string | null;
  skuCode: string | null;
  productName: string;
  qualityGrade: string | null;
  packagingFormat: string | null;
  packSize: string | null;
  unit: string;
  moq: number | null;
  unitPrice: number;
  internalUnitCost: number | null;
}

export interface PriceListRecord {
  id: string;
  organizationId: string;
  name: string;
  currencyCode: string;
  defaultIncoterm: string;
  isActive: boolean;
  items: PriceListItemRecord[];
}

export interface QuotationLineRecord {
  id: string;
  alternativeId: string;
  knowledgeItemId: string | null;
  priceListItemId: string | null;
  skuCode: string | null;
  productName: string;
  qualityGrade: string | null;
  certifications: string | null;
  packagingFormat: string | null;
  packSize: string | null;
  unitsPerCase: number | null;
  labelLanguage: string | null;
  quantity: number;
  unit: string;
  moq: number | null;
  unitPrice: number;
  discountPct: number;
  taxPct: number;
  internalUnitCost: number | null;
  lineTotal: number;
  sortOrder: number;
}

export interface QuotationChargeRecord {
  id: string;
  alternativeId: string;
  chargeType: QuotationChargeType;
  label: string;
  handlingStatus: ChargeHandlingStatus;
  isRequired: boolean;
  amount: number;
  notes: string | null;
  sortOrder: number;
}

export interface QuotationAlternativeRecord {
  id: string;
  label: string;
  notes: string | null;
  isSelectedByBuyer: boolean;
  sortOrder: number;
  lines: QuotationLineRecord[];
  charges: QuotationChargeRecord[];
  totals: AlternativeTotalsSummary;
}

export interface QuotationVersionRecord {
  id: string;
  versionNumber: number;
  statusAtSnapshot: string;
  isLocked: boolean;
  totalsSnapshot: Record<string, unknown>;
  changeNotes: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface QuotationSummary {
  id: string;
  organizationId: string;
  dealId: string;
  dealName: string | null;
  companyName: string | null;
  contactId: string | null;
  contactName: string | null;
  quoteNumber: string;
  currentVersion: number;
  status: QuotationStatus;
  statusLabel: string;
  validityDate: string | null;
  currencyCode: string;
  incoterm: string;
  namedPlace: string | null;
  ownerUserId: string;
  ownerName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationDetail extends QuotationSummary {
  paymentTerms: string | null;
  confirmedDispatchTiming: string | null;
  exclusions: string | null;
  sellerHeaderSnapshot: {
    legalName: string;
    taxId?: string | null;
    address?: string | null;
    bankDetails?: string | null;
  };
  externalPdfPath: string | null;
  externalPdfName: string | null;
  acceptedPoRef: string | null;
  acceptanceEvidenceNotes: string | null;
  acceptedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  alternatives: QuotationAlternativeRecord[];
  versions: QuotationVersionRecord[];
}

function generateQuoteNumber(): string {
  const year = new Date().getUTCFullYear();
  const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `QT-${year}-${suffix}`;
}

export async function listPriceLists(
  orgId: string,
  callerRole: Role,
  callerPermissions?: MemberPermissions | null
): Promise<PriceListRecord[]> {
  const supabase = await createClient();
  const showCosts = canViewInternalCosts(callerRole, callerPermissions);

  const { data: listsData, error } = await supabase
    .from("price_lists")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });

  if (error || !listsData) return [];

  const { data: itemsData } = await supabase
    .from("price_list_items")
    .select("*")
    .eq("organization_id", orgId)
    .order("product_name", { ascending: true });

  const itemsByList = new Map<string, PriceListItemRecord[]>();
  for (const raw of (itemsData || []) as unknown as Array<Record<string, unknown>>) {
    const listId = String(raw.price_list_id);
    const list = itemsByList.get(listId) || [];
    list.push({
      id: String(raw.id),
      priceListId: listId,
      knowledgeItemId: raw.knowledge_item_id ? String(raw.knowledge_item_id) : null,
      skuCode: raw.sku_code ? String(raw.sku_code) : null,
      productName: String(raw.product_name),
      qualityGrade: raw.quality_grade ? String(raw.quality_grade) : null,
      packagingFormat: raw.packaging_format ? String(raw.packaging_format) : null,
      packSize: raw.pack_size ? String(raw.pack_size) : null,
      unit: String(raw.unit || "cartons"),
      moq: raw.moq !== null && raw.moq !== undefined ? Number(raw.moq) : null,
      unitPrice: Number(raw.unit_price),
      // Strictly strip internal cost for unauthorized roles
      internalUnitCost:
        showCosts && raw.internal_unit_cost !== null && raw.internal_unit_cost !== undefined
          ? Number(raw.internal_unit_cost)
          : null,
    });
    itemsByList.set(listId, list);
  }

  return (listsData as unknown as Array<Record<string, unknown>>).map((pl) => ({
    id: String(pl.id),
    organizationId: String(pl.organization_id),
    name: String(pl.name),
    currencyCode: String(pl.currency_code || "USD"),
    defaultIncoterm: String(pl.default_incoterm || "FOB"),
    isActive: Boolean(pl.is_active),
    items: itemsByList.get(String(pl.id)) || [],
  }));
}

export async function createPriceList(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    name: string;
    currency_code: string;
    default_incoterm: string;
  }
): Promise<PriceListRecord> {
  if (callerRole !== "admin" && callerRole !== "manager") {
    throw new ForbiddenError("Only Administrators or Trade Managers can create tenant price lists.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_lists")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      currency_code: input.currency_code.trim().toUpperCase(),
      default_incoterm: input.default_incoterm.trim().toUpperCase(),
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create price list: ${error?.message || "Unknown error"}`);
  }

  return {
    id: String(data.id),
    organizationId: String(data.organization_id),
    name: String(data.name),
    currencyCode: String(data.currency_code),
    defaultIncoterm: String(data.default_incoterm),
    isActive: Boolean(data.is_active),
    items: [],
  };
}

export async function addPriceListItem(
  orgId: string,
  callerRole: Role,
  priceListId: string,
  input: {
    knowledge_item_id?: string | null;
    sku_code?: string | null;
    product_name: string;
    quality_grade?: string | null;
    packaging_format?: string | null;
    pack_size?: string | null;
    unit?: string;
    moq?: number | null;
    unit_price: number;
    internal_unit_cost?: number | null;
  }
) {
  if (callerRole !== "admin" && callerRole !== "manager") {
    throw new ForbiddenError("Only Administrators or Trade Managers can add price list items.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("price_list_items")
    .insert({
      organization_id: orgId,
      price_list_id: priceListId,
      knowledge_item_id: input.knowledge_item_id || null,
      sku_code: input.sku_code?.trim() || null,
      product_name: input.product_name.trim(),
      quality_grade: input.quality_grade?.trim() || null,
      packaging_format: input.packaging_format?.trim() || null,
      pack_size: input.pack_size?.trim() || null,
      unit: input.unit?.trim() || "cartons",
      moq: input.moq ?? null,
      unit_price: input.unit_price,
      internal_unit_cost: input.internal_unit_cost ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to add price list item: ${error?.message || "Unknown error"}`);
  }

  return data;
}

export async function listQuotations(
  orgId: string,
  filters: { status?: string; dealId?: string; search?: string } = {}
): Promise<QuotationSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("quotations")
    .select(
      `
      id,
      organization_id,
      deal_id,
      contact_id,
      quote_number,
      current_version,
      status,
      validity_date,
      currency_code,
      incoterm,
      named_place,
      owner_user_id,
      created_at,
      updated_at,
      deals (id, name, external_companies (name)),
      contacts (id, full_name),
      owner:profiles!quotations_owner_user_id_fkey (full_name)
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
    query = query.or(`quote_number.ilike.%${s}%,named_place.ilike.%${s}%`);
  }

  query = query.order("updated_at", { ascending: false });
  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list quotations: ${error.message}`);
  }

  return ((data || []) as unknown as Array<Record<string, unknown>>).map((q) => {
    const status = (q.status as QuotationStatus) || "draft";
    const deal = q.deals as {
      name?: string;
      external_companies?: { name?: string } | null;
    } | null;
    const contact = q.contacts as { full_name?: string } | null;
    const owner = q.owner as { full_name?: string } | null;

    return {
      id: String(q.id),
      organizationId: String(q.organization_id),
      dealId: String(q.deal_id),
      dealName: deal?.name || null,
      companyName: deal?.external_companies?.name || null,
      contactId: q.contact_id ? String(q.contact_id) : null,
      contactName: contact?.full_name || null,
      quoteNumber: String(q.quote_number),
      currentVersion: Number(q.current_version) || 1,
      status,
      statusLabel: QUOTATION_STATUS_LABELS[status] || status,
      validityDate: q.validity_date ? String(q.validity_date) : null,
      currencyCode: String(q.currency_code || "USD"),
      incoterm: String(q.incoterm || "FOB"),
      namedPlace: q.named_place ? String(q.named_place) : null,
      ownerUserId: String(q.owner_user_id),
      ownerName: owner?.full_name || null,
      createdAt: String(q.created_at),
      updatedAt: String(q.updated_at),
    };
  });
}

export async function getQuotationById(
  orgId: string,
  quotationId: string,
  auth: { callerRole: Role; callerPermissions?: MemberPermissions | null }
): Promise<QuotationDetail> {
  const supabase = await createClient();
  const showCosts = canViewInternalCosts(auth.callerRole, auth.callerPermissions);

  const { data: q, error } = await supabase
    .from("quotations")
    .select(
      `
      *,
      deals (id, name, external_companies (name)),
      contacts (id, full_name),
      owner:profiles!quotations_owner_user_id_fkey (full_name)
    `
    )
    .eq("organization_id", orgId)
    .eq("id", quotationId)
    .single();

  if (error || !q) {
    throw new Error("Quotation not found or inaccessible.");
  }

  const currentVersion = Number(q.current_version) || 1;

  const [{ data: altsData }, { data: linesData }, { data: chargesData }, { data: versionsData }] =
    await Promise.all([
      supabase
        .from("quotation_alternatives")
        .select("*")
        .eq("organization_id", orgId)
        .eq("quotation_id", quotationId)
        .eq("version_number", currentVersion)
        .order("sort_order", { ascending: true }),
      supabase
        .from("quotation_line_items")
        .select("*")
        .eq("organization_id", orgId)
        .eq("quotation_id", quotationId)
        .eq("version_number", currentVersion)
        .order("sort_order", { ascending: true }),
      supabase
        .from("quotation_charges")
        .select("*")
        .eq("organization_id", orgId)
        .eq("quotation_id", quotationId)
        .eq("version_number", currentVersion)
        .order("sort_order", { ascending: true }),
      supabase
        .from("quotation_versions")
        .select("*")
        .eq("organization_id", orgId)
        .eq("quotation_id", quotationId)
        .order("version_number", { ascending: false }),
    ]);

  const rawLines = (linesData || []) as unknown as Array<Record<string, unknown>>;
  const rawCharges = (chargesData || []) as unknown as Array<Record<string, unknown>>;

  const alternatives: QuotationAlternativeRecord[] = (
    (altsData || []) as unknown as Array<Record<string, unknown>>
  ).map((alt) => {
    const altId = String(alt.id);
    const lines: QuotationLineRecord[] = rawLines
      .filter((l) => String(l.alternative_id) === altId)
      .map((l) => {
        const qty = Number(l.quantity) || 0;
        const unitPrice = Number(l.unit_price) || 0;
        const disc = Number(l.discount_pct) || 0;
        const tax = Number(l.tax_pct) || 0;
        const calc = calculateLineItemTotals({
          quantity: qty,
          unitPrice,
          discountPct: disc,
          taxPct: tax,
        });

        const rawInternalCost =
          l.internal_unit_cost !== null && l.internal_unit_cost !== undefined
            ? Number(l.internal_unit_cost)
            : null;

        return {
          id: String(l.id),
          alternativeId: altId,
          knowledgeItemId: l.knowledge_item_id ? String(l.knowledge_item_id) : null,
          priceListItemId: l.price_list_item_id ? String(l.price_list_item_id) : null,
          skuCode: l.sku_code ? String(l.sku_code) : null,
          productName: String(l.product_name),
          qualityGrade: l.quality_grade ? String(l.quality_grade) : null,
          certifications: l.certifications ? String(l.certifications) : null,
          packagingFormat: l.packaging_format ? String(l.packaging_format) : null,
          packSize: l.pack_size ? String(l.pack_size) : null,
          unitsPerCase: l.units_per_case ? Number(l.units_per_case) : null,
          labelLanguage: l.label_language ? String(l.label_language) : null,
          quantity: qty,
          unit: String(l.unit || "cartons"),
          moq: l.moq !== null && l.moq !== undefined ? Number(l.moq) : null,
          unitPrice,
          discountPct: disc,
          taxPct: tax,
          // Strictly strip internal cost unless role/permissions allow viewing costs
          internalUnitCost: showCosts ? rawInternalCost : null,
          lineTotal: calc.lineTotal,
          sortOrder: Number(l.sort_order) || 0,
        };
      });

    const charges: QuotationChargeRecord[] = rawCharges
      .filter((c) => String(c.alternative_id) === altId)
      .map((c) => ({
        id: String(c.id),
        alternativeId: altId,
        chargeType: c.charge_type as QuotationChargeType,
        label: String(c.label),
        handlingStatus: (c.handling_status as ChargeHandlingStatus) || "awaiting_confirmation",
        isRequired: Boolean(c.is_required),
        amount: Number(c.amount) || 0,
        notes: c.notes ? String(c.notes) : null,
        sortOrder: Number(c.sort_order) || 0,
      }));

    const totals = calculateAlternativeSummary({
      lines: lines.map((l) => ({
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discountPct: l.discountPct,
        taxPct: l.taxPct,
        internalUnitCost: l.internalUnitCost,
      })),
      charges: charges.map((c) => ({
        handlingStatus: c.handlingStatus,
        isRequired: c.isRequired,
        amount: c.amount,
      })),
      includeInternalCosts: showCosts,
    });

    return {
      id: altId,
      label: String(alt.label),
      notes: alt.notes ? String(alt.notes) : null,
      isSelectedByBuyer: Boolean(alt.is_selected_by_buyer),
      sortOrder: Number(alt.sort_order) || 0,
      lines,
      charges,
      totals,
    };
  });

  const status = (q.status as QuotationStatus) || "draft";
  const deal = q.deals as {
    name?: string;
    external_companies?: { name?: string } | null;
  } | null;
  const contact = q.contacts as { full_name?: string } | null;
  const owner = q.owner as { full_name?: string } | null;
  const rawSeller = (q.seller_header_snapshot as Record<string, unknown> | null) || {};

  return {
    id: String(q.id),
    organizationId: String(q.organization_id),
    dealId: String(q.deal_id),
    dealName: deal?.name || null,
    companyName: deal?.external_companies?.name || null,
    contactId: q.contact_id ? String(q.contact_id) : null,
    contactName: contact?.full_name || null,
    quoteNumber: String(q.quote_number),
    currentVersion,
    status,
    statusLabel: QUOTATION_STATUS_LABELS[status] || status,
    validityDate: q.validity_date ? String(q.validity_date) : null,
    currencyCode: String(q.currency_code || "USD"),
    incoterm: String(q.incoterm || "FOB"),
    namedPlace: q.named_place ? String(q.named_place) : null,
    paymentTerms: q.payment_terms ? String(q.payment_terms) : null,
    confirmedDispatchTiming: q.confirmed_dispatch_timing ? String(q.confirmed_dispatch_timing) : null,
    exclusions: q.exclusions ? String(q.exclusions) : null,
    sellerHeaderSnapshot: {
      legalName: String(rawSeller.legalName || "Seller Workspace"),
      taxId: rawSeller.taxId ? String(rawSeller.taxId) : null,
      address: rawSeller.address ? String(rawSeller.address) : null,
      bankDetails: rawSeller.bankDetails ? String(rawSeller.bankDetails) : null,
    },
    externalPdfPath: q.external_pdf_path ? String(q.external_pdf_path) : null,
    externalPdfName: q.external_pdf_name ? String(q.external_pdf_name) : null,
    acceptedPoRef: q.accepted_po_ref ? String(q.accepted_po_ref) : null,
    acceptanceEvidenceNotes: q.acceptance_evidence_notes ? String(q.acceptance_evidence_notes) : null,
    acceptedAt: q.accepted_at ? String(q.accepted_at) : null,
    approvedBy: q.approved_by ? String(q.approved_by) : null,
    approvedAt: q.approved_at ? String(q.approved_at) : null,
    ownerUserId: String(q.owner_user_id),
    ownerName: owner?.full_name || null,
    createdAt: String(q.created_at),
    updatedAt: String(q.updated_at),
    alternatives,
    versions: ((versionsData || []) as unknown as Array<Record<string, unknown>>).map((v) => ({
      id: String(v.id),
      versionNumber: Number(v.version_number),
      statusAtSnapshot: String(v.status_at_snapshot),
      isLocked: Boolean(v.is_locked),
      totalsSnapshot: (v.totals_snapshot as Record<string, unknown>) || {},
      changeNotes: v.change_notes ? String(v.change_notes) : null,
      approvedBy: v.approved_by ? String(v.approved_by) : null,
      approvedAt: v.approved_at ? String(v.approved_at) : null,
      createdAt: String(v.created_at),
    })),
  };
}

export async function createQuotation(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  input: {
    deal_id: string;
    contact_id?: string | null;
    currency_code?: string;
    incoterm?: string;
    named_place?: string | null;
    payment_terms?: string | null;
    validity_date?: string | null;
    confirmed_dispatch_timing?: string | null;
    exclusions?: string | null;
  }
): Promise<QuotationDetail> {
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
  if (!isApprover && deal.owner_user_id !== userId && deal.created_by !== userId) {
    throw new ForbiddenError("You can only create quotations for opportunities you own.");
  }

  let sellerHeader = {
    legalName: "Export Seller Workspace",
    taxId: null as string | null,
    address: null as string | null,
    bankDetails: null as string | null,
  };
  let defaultCurrency = "USD";
  let defaultIncoterm = "FOB";
  try {
    const settings = await getOrganizationSettings(orgId);
    defaultCurrency = settings.defaultCurrency || "USD";
    defaultIncoterm = settings.defaultIncoterm || "FOB";
    sellerHeader = {
      legalName: settings.sellerLegalName || settings.name,
      taxId: settings.sellerTaxId,
      address: settings.sellerAddress,
      bankDetails: settings.sellerBankDetails,
    };
  } catch {
    // Graceful fallback in unit tests
  }

  const quoteNumber = generateQuoteNumber();
  const { data: created, error } = await supabase
    .from("quotations")
    .insert({
      organization_id: orgId,
      deal_id: input.deal_id,
      contact_id: input.contact_id || null,
      quote_number: quoteNumber,
      current_version: 1,
      status: "draft",
      currency_code: (input.currency_code || defaultCurrency).toUpperCase(),
      incoterm: (input.incoterm || defaultIncoterm).toUpperCase(),
      named_place: input.named_place?.trim() || null,
      payment_terms: input.payment_terms?.trim() || null,
      validity_date: input.validity_date ? input.validity_date.slice(0, 10) : null,
      confirmed_dispatch_timing: input.confirmed_dispatch_timing?.trim() || null,
      exclusions: input.exclusions?.trim() || null,
      seller_header_snapshot: sellerHeader,
      owner_user_id: deal.owner_user_id || userId,
      created_by: userId,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`Failed to create quotation: ${error?.message || "Unknown error"}`);
  }

  // Create default Option A alternative + default freight & insurance charge rows awaiting confirmation
  const { data: alt } = await supabase
    .from("quotation_alternatives")
    .insert({
      organization_id: orgId,
      quotation_id: created.id,
      version_number: 1,
      label: "Option A — Primary Offer",
      sort_order: 0,
    })
    .select("id")
    .single();

  if (alt) {
    await supabase.from("quotation_line_items").insert({
      organization_id: orgId,
      quotation_id: created.id,
      version_number: 1,
      alternative_id: alt.id,
      product_name: "Product Line 1",
      quantity: 1,
      unit: "cartons",
      unit_price: 0,
      discount_pct: 0,
      tax_pct: 0,
      line_total: 0,
      sort_order: 0,
    });

    await supabase.from("quotation_charges").insert([
      {
        organization_id: orgId,
        quotation_id: created.id,
        version_number: 1,
        alternative_id: alt.id,
        charge_type: "freight",
        label: "Ocean / Air Freight",
        handling_status: "awaiting_confirmation",
        is_required: true,
        amount: 0,
        sort_order: 0,
      },
      {
        organization_id: orgId,
        quotation_id: created.id,
        version_number: 1,
        alternative_id: alt.id,
        charge_type: "insurance",
        label: "Marine Cargo Insurance",
        handling_status: "excluded",
        is_required: false,
        amount: 0,
        sort_order: 1,
      },
    ]);
  }

  return getQuotationById(orgId, created.id, { callerRole, callerPermissions });
}

/**
 * Saves quotation edits. If the quotation is currently Approved or Sent,
 * locks the prior approved version in `quotation_versions`, spawns version v(N+1),
 * and resets status to 'draft' requiring renewed approval!
 */
export async function saveQuotationEdits(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  quotationId: string,
  input: SaveQuotationInput
): Promise<QuotationDetail> {
  const existing = await getQuotationById(orgId, quotationId, {
    callerRole: "admin", // internal check needs raw structure while caller check preserves costs
  });

  const isApprover = callerRole === "admin" || callerRole === "manager";
  if (!isApprover && existing.ownerUserId !== userId) {
    throw new ForbiddenError("You can only edit quotations you own.");
  }
  if (existing.status === "accepted") {
    throw new ForbiddenError("Accepted quotations are locked and cannot be edited.");
  }

  const showCosts = canViewInternalCosts(callerRole, callerPermissions);
  const supabase = await createClient();
  const now = new Date().toISOString();

  const wasApprovedOrSent = existing.status === "approved" || existing.status === "sent";
  const targetVersion = wasApprovedOrSent ? existing.currentVersion + 1 : existing.currentVersion;
  const nextStatus: QuotationStatus = wasApprovedOrSent ? "draft" : existing.status;

  if (wasApprovedOrSent) {
    // Ensure prior approved version is explicitly snapshot-locked before spawning v(N+1)
    await supabase.from("quotation_versions").upsert(
      {
        organization_id: orgId,
        quotation_id: quotationId,
        version_number: existing.currentVersion,
        status_at_snapshot: existing.status,
        is_locked: true,
        totals_snapshot: {
          alternatives: existing.alternatives.map((a) => ({
            label: a.label,
            grandTotal: a.totals.grandTotal,
          })),
        },
        snapshot_payload: { alternatives: existing.alternatives },
        change_notes: input.change_notes || `Locked approved v${existing.currentVersion} before editing`,
        approved_by: existing.approvedBy,
        approved_at: existing.approvedAt,
        created_by: userId,
      },
      { onConflict: "organization_id,quotation_id,version_number" }
    );
  } else {
    // Replace working draft lines/charges/alternatives for current uncommitted version
    await supabase
      .from("quotation_alternatives")
      .delete()
      .eq("organization_id", orgId)
      .eq("quotation_id", quotationId)
      .eq("version_number", targetVersion);
  }

  await supabase
    .from("quotations")
    .update({
      current_version: targetVersion,
      status: nextStatus,
      currency_code: (input.currency_code || existing.currencyCode).toUpperCase(),
      incoterm: (input.incoterm || existing.incoterm).toUpperCase(),
      named_place: input.named_place !== undefined ? input.named_place?.trim() || null : existing.namedPlace,
      payment_terms:
        input.payment_terms !== undefined ? input.payment_terms?.trim() || null : existing.paymentTerms,
      validity_date:
        input.validity_date !== undefined
          ? input.validity_date
            ? input.validity_date.slice(0, 10)
            : null
          : existing.validityDate,
      confirmed_dispatch_timing:
        input.confirmed_dispatch_timing !== undefined
          ? input.confirmed_dispatch_timing?.trim() || null
          : existing.confirmedDispatchTiming,
      exclusions:
        input.exclusions !== undefined ? input.exclusions?.trim() || null : existing.exclusions,
      approved_by: wasApprovedOrSent ? null : existing.approvedBy,
      approved_at: wasApprovedOrSent ? null : existing.approvedAt,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", quotationId);

  // Build map of existing internal costs by product/line id so unauthorized editors do not wipe internal costs
  const priorCostsByLineId = new Map<string, number | null>();
  for (const a of existing.alternatives) {
    for (const l of a.lines) {
      priorCostsByLineId.set(l.id, l.internalUnitCost);
    }
  }

  for (let altIdx = 0; altIdx < input.alternatives.length; altIdx++) {
    const altInput = input.alternatives[altIdx];
    const { data: altRow, error: altErr } = await supabase
      .from("quotation_alternatives")
      .insert({
        organization_id: orgId,
        quotation_id: quotationId,
        version_number: targetVersion,
        label: altInput.label.trim(),
        notes: altInput.notes?.trim() || null,
        is_selected_by_buyer: Boolean(altInput.is_selected_by_buyer),
        sort_order: altIdx,
      })
      .select("id")
      .single();

    if (altErr || !altRow) {
      throw new Error(`Failed to save offer option: ${altErr?.message || "Unknown"}`);
    }

    const lineInserts = altInput.lines.map((line, lineIdx) => {
      const calc = calculateLineItemTotals({
        quantity: Number(line.quantity),
        unitPrice: Number(line.unit_price),
        discountPct: Number(line.discount_pct || 0),
        taxPct: Number(line.tax_pct || 0),
      });

      const preservedCost = line.id ? priorCostsByLineId.get(line.id) ?? null : null;
      const effectiveCost = showCosts
        ? line.internal_unit_cost !== undefined
          ? line.internal_unit_cost
          : preservedCost
        : preservedCost;

      return {
        organization_id: orgId,
        quotation_id: quotationId,
        version_number: targetVersion,
        alternative_id: altRow.id,
        knowledge_item_id: line.knowledge_item_id || null,
        price_list_item_id: line.price_list_item_id || null,
        sku_code: line.sku_code?.trim() || null,
        product_name: line.product_name.trim(),
        quality_grade: line.quality_grade?.trim() || null,
        certifications: line.certifications?.trim() || null,
        packaging_format: line.packaging_format?.trim() || null,
        pack_size: line.pack_size?.trim() || null,
        units_per_case: line.units_per_case ?? null,
        label_language: line.label_language?.trim() || null,
        quantity: Number(line.quantity),
        unit: (line.unit || "cartons").trim(),
        moq: line.moq ?? null,
        unit_price: Number(line.unit_price),
        discount_pct: Number(line.discount_pct || 0),
        tax_pct: Number(line.tax_pct || 0),
        internal_unit_cost: effectiveCost,
        line_total: calc.lineTotal,
        sort_order: lineIdx,
      };
    });

    const { error: linesErr } = await supabase.from("quotation_line_items").insert(lineInserts);
    if (linesErr) {
      throw new Error(`Failed to save quotation line items: ${linesErr.message}`);
    }

    if (altInput.charges && altInput.charges.length > 0) {
      const chargeInserts = altInput.charges.map((ch, chIdx) => ({
        organization_id: orgId,
        quotation_id: quotationId,
        version_number: targetVersion,
        alternative_id: altRow.id,
        charge_type: ch.charge_type,
        label: ch.label.trim(),
        handling_status: ch.handling_status || "awaiting_confirmation",
        is_required: ch.is_required ?? true,
        amount: Number(ch.amount || 0),
        notes: ch.notes?.trim() || null,
        sort_order: chIdx,
      }));
      const { error: chErr } = await supabase.from("quotation_charges").insert(chargeInserts);
      if (chErr) {
        throw new Error(`Failed to save quotation charges: ${chErr.message}`);
      }
    }
  }

  return getQuotationById(orgId, quotationId, { callerRole, callerPermissions });
}

export async function transitionQuotationStatus(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  quotationId: string,
  input: {
    action:
      | "submit_for_approval"
      | "approve"
      | "mark_sent"
      | "record_acceptance"
      | "mark_declined"
      | "mark_expired";
    accepted_po_ref?: string | null;
    acceptance_evidence_notes?: string | null;
    selected_alternative_id?: string | null;
    change_notes?: string | null;
  }
): Promise<QuotationDetail> {
  const existing = await getQuotationById(orgId, quotationId, {
    callerRole,
    callerPermissions,
  });

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (!isManagerOrAdmin && existing.ownerUserId !== userId) {
    throw new ForbiddenError("You can only transition quotations you own.");
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  const hasUnresolvedCharges = existing.alternatives.some(
    (a) => a.totals.hasUnresolvedRequiredCharges
  );
  const maxDiscountObserved = Math.max(
    0,
    ...existing.alternatives.map((a) => a.totals.maxDiscountPct)
  );

  if (input.action === "submit_for_approval") {
    if (hasUnresolvedCharges) {
      throw new Error(
        "Resolve all required charges marked 'Awaiting Confirmation' before submitting for approval."
      );
    }
    await supabase
      .from("quotations")
      .update({ status: "pending_approval", updated_at: now })
      .eq("organization_id", orgId)
      .eq("id", quotationId);
  } else if (input.action === "approve") {
    if (!canApproveQuotations(callerRole, callerPermissions)) {
      throw new ForbiddenError(
        "You do not hold quotation approval authority. Submit this quote for Manager or Admin approval."
      );
    }
    if (hasUnresolvedCharges) {
      throw new Error(
        "Approval blocked: resolve all required charges marked 'Awaiting Confirmation' first."
      );
    }

    const maxAllowed =
      callerRole === "admin" ? 100 : callerPermissions?.maxDiscountPct ?? 0;
    if (maxDiscountObserved > maxAllowed) {
      throw new ForbiddenError(
        `Maximum line discount (${maxDiscountObserved}%) exceeds your approval limit (${maxAllowed}%). Escalate to Admin.`
      );
    }

    // Organization minimum gross margin floor check (server-side using full internal cost view
    // so callers lacking cost visibility cannot bypass the floor).
    let minMarginFloor: number | null = null;
    try {
      const settings = await getOrganizationSettings(orgId);
      minMarginFloor = settings.minGrossMarginPct ?? null;
    } catch {
      minMarginFloor = null;
    }

    if (minMarginFloor !== null && minMarginFloor > 0) {
      const internalQuote = await getQuotationById(orgId, quotationId, {
        callerRole: "admin",
      });
      const belowFloorAlt = internalQuote.alternatives.find((alt) => {
        const gm = alt.totals.internalMargin?.grossMarginPct;
        return gm !== null && gm !== undefined && gm < minMarginFloor!;
      });

      if (belowFloorAlt) {
        const observed = belowFloorAlt.totals.internalMargin?.grossMarginPct ?? 0;
        if (callerRole !== "admin") {
          throw new ForbiddenError(
            `Gross margin (${observed}%) on "${belowFloorAlt.label}" is below the ${minMarginFloor}% minimum margin floor. Escalate to an Administrator.`
          );
        }
        if (!input.change_notes?.trim()) {
          throw new Error(
            `Admin override required: "${belowFloorAlt.label}" has a ${observed}% gross margin (below the ${minMarginFloor}% floor). Provide an override reason in change_notes.`
          );
        }
      }
    }

    await supabase
      .from("quotations")
      .update({
        status: "approved",
        approved_by: userId,
        approved_at: now,
        updated_at: now,
      })
      .eq("organization_id", orgId)
      .eq("id", quotationId);

    // Record immutable approved snapshot
    await supabase.from("quotation_versions").upsert(
      {
        organization_id: orgId,
        quotation_id: quotationId,
        version_number: existing.currentVersion,
        status_at_snapshot: "approved",
        is_locked: true,
        totals_snapshot: {
          alternatives: existing.alternatives.map((a) => ({
            label: a.label,
            grandTotal: a.totals.grandTotal,
          })),
        },
        snapshot_payload: {
          quoteNumber: existing.quoteNumber,
          version: existing.currentVersion,
          currencyCode: existing.currencyCode,
          incoterm: existing.incoterm,
          namedPlace: existing.namedPlace,
        },
        change_notes: input.change_notes?.trim() || `Approved version v${existing.currentVersion}`,
        approved_by: userId,
        approved_at: now,
        created_by: userId,
      },
      { onConflict: "organization_id,quotation_id,version_number" }
    );
  } else if (input.action === "mark_sent") {
    if (existing.status !== "approved") {
      throw new Error("Only an Approved quotation can be marked as Sent to the buyer.");
    }
    await supabase
      .from("quotations")
      .update({ status: "sent", updated_at: now })
      .eq("organization_id", orgId)
      .eq("id", quotationId);
  } else if (input.action === "record_acceptance") {
    if (existing.status !== "approved" && existing.status !== "sent") {
      throw new Error("Only Approved or Sent quotations can be accepted by the buyer.");
    }
    if (!input.accepted_po_ref?.trim() && !input.acceptance_evidence_notes?.trim()) {
      throw new Error("Provide customer PO reference or acceptance evidence notes.");
    }
    if (input.selected_alternative_id) {
      await supabase
        .from("quotation_alternatives")
        .update({ is_selected_by_buyer: false })
        .eq("organization_id", orgId)
        .eq("quotation_id", quotationId)
        .eq("version_number", existing.currentVersion);
      await supabase
        .from("quotation_alternatives")
        .update({ is_selected_by_buyer: true })
        .eq("organization_id", orgId)
        .eq("id", input.selected_alternative_id);
    }

    await supabase
      .from("quotations")
      .update({
        status: "accepted",
        accepted_po_ref: input.accepted_po_ref?.trim() || null,
        acceptance_evidence_notes: input.acceptance_evidence_notes?.trim() || null,
        accepted_at: now,
        updated_at: now,
      })
      .eq("organization_id", orgId)
      .eq("id", quotationId);
  } else if (input.action === "mark_declined") {
    await supabase
      .from("quotations")
      .update({ status: "declined", updated_at: now })
      .eq("organization_id", orgId)
      .eq("id", quotationId);
  } else if (input.action === "mark_expired") {
    await supabase
      .from("quotations")
      .update({ status: "expired", updated_at: now })
      .eq("organization_id", orgId)
      .eq("id", quotationId);
  }

  return getQuotationById(orgId, quotationId, { callerRole, callerPermissions });
}

/**
 * Prepares an AI accompanying email & WhatsApp draft strictly from customer-facing
 * approved quotation terms. NEVER passes internal_unit_cost or margin figures to AI!
 */
export async function prepareQuotationAccompanyingDraft(
  orgId: string,
  userId: string,
  callerRole: Role,
  quotationId: string
): Promise<{ draftId: string }> {
  // Always load with callerRole = "employee" (no internal costs!) when building customer drafts
  const safeQuote = await getQuotationById(orgId, quotationId, { callerRole: "employee" });
  if (callerRole !== "admin" && callerRole !== "manager" && safeQuote.ownerUserId !== userId) {
    throw new ForbiddenError("You can only prepare drafts for quotations you own.");
  }

  // Gate: Draft Cover Email requires an approved/sent/accepted quotation AND a real linked contact email
  const ALLOWED_COVER_EMAIL_STATUSES: QuotationStatus[] = ["approved", "sent", "accepted"];
  if (!ALLOWED_COVER_EMAIL_STATUSES.includes(safeQuote.status)) {
    throw new Error(
      "Quotation must be approved before drafting a cover email. Submit and approve this quotation first."
    );
  }
  if (!safeQuote.contactId) {
    throw new Error(
      "Link a real buyer contact to this quotation before drafting a cover email."
    );
  }

  let approvedKnowledge = [] as Awaited<ReturnType<typeof getApprovedKnowledgeForAi>>;
  try {
    approvedKnowledge = await getApprovedKnowledgeForAi(orgId);
  } catch {
    approvedKnowledge = [];
  }

  const offersText = safeQuote.alternatives
    .map(
      (a) =>
        `${a.label}: ${safeQuote.currencyCode} ${a.totals.grandTotal.toFixed(2)} (${a.lines
          .map((l) => `${l.productName} x ${l.quantity} ${l.unit}`)
          .join(", ")})`
    )
    .join("\n");

  const supabase = await createClient();
  const { data: c } = await supabase
    .from("contacts")
    .select("email, phone")
    .eq("organization_id", orgId)
    .eq("id", safeQuote.contactId)
    .maybeSingle();

  const contactEmail = c?.email ? String(c.email).trim() : "";
  if (!contactEmail || !contactEmail.includes("@")) {
    throw new Error(
      "The linked buyer contact does not have a valid email address. Add an email address on the contact record first."
    );
  }
  const contactPhone = c?.phone ? String(c.phone) : null;

  let subject = `Quotation ${safeQuote.quoteNumber} (v${safeQuote.currentVersion}) — ${safeQuote.companyName || safeQuote.dealName || "Export Offer"}`;
  let body = `Dear ${safeQuote.contactName || "Partner"},\n\nPlease find attached our formal commercial quotation ${safeQuote.quoteNumber} (Version v${safeQuote.currentVersion}).\n\nCommercial Summary:\n- Incoterm: ${safeQuote.incoterm}${safeQuote.namedPlace ? ` ${safeQuote.namedPlace}` : ""}\n- Currency: ${safeQuote.currencyCode}\n- Validity: ${safeQuote.validityDate || "[Specify Validity Date]"}\n- Payment Terms: ${safeQuote.paymentTerms || "[Specify Payment Terms]"}\n\nOffer Summary:\n${offersText}\n\n[Attach Generated Quotation PDF]\n\nBest regards,\nExport Sales Team`;
  let whatsappBody = `Hello ${safeQuote.contactName || "Partner"},\nWe have prepared Quotation *${safeQuote.quoteNumber} (v${safeQuote.currentVersion})* under ${safeQuote.incoterm}${safeQuote.namedPlace ? ` ${safeQuote.namedPlace}` : ""}.\n\n${offersText}\n\nValid until: ${safeQuote.validityDate || "[Confirm Validity Date]"}. Please let us know if you'd like to confirm any option.`;
  let placeholders = ["[Attach Generated Quotation PDF]"];

  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      const prompt = `Write a formal B2B quotation cover email and concise whatsapp_message grounded ONLY in:
<quotation_facts>
Quote Number: ${safeQuote.quoteNumber} (v${safeQuote.currentVersion})
Buyer: ${safeQuote.contactName || "Buyer"} (${safeQuote.companyName || "Company"})
Currency: ${safeQuote.currencyCode}
Incoterm: ${safeQuote.incoterm} ${safeQuote.namedPlace || ""}
Validity Date: ${safeQuote.validityDate || "Not specified"}
Payment Terms: ${safeQuote.paymentTerms || "Not specified"}
Offers:
${offersText}
</quotation_facts>
Use [Attach Generated Quotation PDF] and never invent discounts or delivery promises.`;
      const generated = await generateGroundedEmailDraftWithGemini(prompt);
      if (generated) {
        subject = generated.subject;
        body = `${generated.greeting}\n\n${generated.body}\n\n${generated.closing}`;
        if (generated.whatsapp_message?.trim()) {
          whatsappBody = generated.whatsapp_message.trim();
        }
        placeholders = generated.anti_hallucination_placeholders;
      }
    } catch {
      // Keep deterministic grounded cover message
    }
  }

  const { data: draftRecord, error } = await supabase
    .from("email_drafts")
    .insert({
      organization_id: orgId,
      created_by: userId,
      owner_user_id: userId,
      contact_id: safeQuote.contactId,
      deal_id: safeQuote.dealId,
      channel: "email",
      recipient_email: contactEmail,
      recipient_name: safeQuote.contactName || "Buyer",
      recipient_phone: contactPhone,
      subject,
      body,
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
    throw new Error(`Failed to prepare quotation draft: ${error?.message || "Unknown error"}`);
  }

  return { draftId: draftRecord.id };
}

export async function attachExternalQuotationPdf(
  orgId: string,
  userId: string,
  callerRole: Role,
  quotationId: string,
  fileName: string,
  storagePath: string
): Promise<void> {
  const supabase = await createClient();
  const { data: quote, error: fetchError } = await supabase
    .from("quotations")
    .select("id, owner_user_id")
    .eq("id", quotationId)
    .eq("organization_id", orgId)
    .single();

  if (fetchError || !quote) {
    throw new Error("Quotation not found");
  }

  if (
    callerRole === "employee" &&
    quote.owner_user_id !== userId
  ) {
    throw new ForbiddenError("You can only attach PDFs to quotations you own.");
  }

  const { error: updateError } = await supabase
    .from("quotations")
    .update({
      external_pdf_path: storagePath,
      external_pdf_name: fileName,
      updated_at: new Date().toISOString(),
    })
    .eq("id", quotationId)
    .eq("organization_id", orgId);

  if (updateError) {
    throw new Error(`Failed to attach external PDF: ${updateError.message}`);
  }
}
