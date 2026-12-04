import { createClient } from "@/lib/supabase/server";
import { checkDuplicateContacts, DuplicateContactMatch } from "@/lib/services/capture";
import {
  executeTradeBuyerSearch,
  getTradeProviderStatus,
  TradeProviderStatus,
  TradeSearchResult,
} from "@/lib/integrations/trade-data-provider";

export interface DiscoveredBuyerRecord {
  id: string;
  organizationId: string;
  providerName: string;
  externalSourceId: string | null;
  isFixtureSample: boolean;
  hsCode: string;
  productDescription: string | null;
  companyName: string;
  countryCode: string | null;
  city: string | null;
  website: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  verificationSource: string;
  shipmentCount12m: number | null;
  importStatus: "new" | "duplicate_review_required" | "imported" | "skipped";
  importedCompanyId: string | null;
  importedContactId: string | null;
  createdAt: string;
}

export interface DiscoveryQuotaEntry {
  id: string;
  providerName: string;
  hsCode: string;
  targetCountryCode: string | null;
  unitsConsumed: number;
  resultsReturned: number;
  isSandbox: boolean;
  createdAt: string;
}

export interface DuplicateCompanyCandidate {
  id: string;
  name: string;
  countryCode: string | null;
  website: string | null;
  matchReason: string;
}

export interface DiscoveryOverview {
  providerStatus: TradeProviderStatus;
  discoveredBuyers: DiscoveredBuyerRecord[];
  quotaLedger: DiscoveryQuotaEntry[];
  quotaSummary: {
    totalQueries: number;
    totalUnitsUsed: number;
    monthUnitsUsed: number;
    sandboxQueriesCount: number;
  };
}

function normalizeCompanyToken(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(llc|ltd|inc|gmbh|co|corp|corporation|limited|sa|srl|bv|ag)\b/g, "")
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

/**
 * Pure duplicate-matching engine for discovered companies against existing CRM companies.
 * Never auto-merges; surfaces matches for explicit human decision.
 */
export function findCompanyDuplicateMatches(
  candidateName: string,
  candidateWebsite: string | null | undefined,
  existingCompanies: Array<{
    id: string;
    name: string;
    country_code?: string | null;
    website?: string | null;
  }>
): DuplicateCompanyCandidate[] {
  const normTarget = normalizeCompanyToken(candidateName);
  const rawLower = candidateName.trim().toLowerCase();
  const cleanHost = candidateWebsite
    ? candidateWebsite
        .replace(/^https?:\/\//i, "")
        .replace(/^www\./i, "")
        .split("/")[0]
        .toLowerCase()
    : "";

  const matches: DuplicateCompanyCandidate[] = [];
  for (const co of existingCompanies) {
    const coLower = co.name.trim().toLowerCase();
    const coNorm = normalizeCompanyToken(co.name);
    const coHost = co.website
      ? co.website
          .replace(/^https?:\/\//i, "")
          .replace(/^www\./i, "")
          .split("/")[0]
          .toLowerCase()
      : "";

    let reason: string | null = null;
    if (cleanHost && coHost && cleanHost === coHost) {
      reason = "Matching website domain";
    } else if (coLower === rawLower) {
      reason = "Exact company name match";
    } else if (
      normTarget.length >= 4 &&
      coNorm.length >= 4 &&
      (coNorm === normTarget || coNorm.includes(normTarget) || normTarget.includes(coNorm))
    ) {
      reason = "Similar normalized company name";
    }

    if (reason) {
      matches.push({
        id: co.id,
        name: co.name,
        countryCode: co.country_code ?? null,
        website: co.website ?? null,
        matchReason: reason,
      });
    }
  }

  return matches;
}

export async function listDiscoveryOverview(
  organizationId: string
): Promise<DiscoveryOverview> {
  const supabase = await createClient();

  const [{ data: buyers, error: bErr }, { data: ledger, error: lErr }] =
    await Promise.all([
      supabase
        .from("discovered_buyers")
        .select("*")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("discovery_quota_ledger")
        .select("*")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  if (bErr) throw new Error(`Failed to fetch discovered buyers: ${bErr.message}`);
  if (lErr) throw new Error(`Failed to fetch quota ledger: ${lErr.message}`);

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const mappedLedger: DiscoveryQuotaEntry[] = (
    (ledger || []) as Array<Record<string, unknown>>
  ).map((row) => ({
    id: String(row.id),
    providerName: String(row.provider_name),
    hsCode: String(row.hs_code),
    targetCountryCode: row.target_country_code ? String(row.target_country_code) : null,
    unitsConsumed: Number(row.units_consumed) || 0,
    resultsReturned: Number(row.results_returned) || 0,
    isSandbox: Boolean(row.is_sandbox),
    createdAt: String(row.created_at),
  }));

  let totalUnitsUsed = 0;
  let monthUnitsUsed = 0;
  let sandboxQueriesCount = 0;

  for (const item of mappedLedger) {
    totalUnitsUsed += item.unitsConsumed;
    if (new Date(item.createdAt) >= monthStart) {
      monthUnitsUsed += item.unitsConsumed;
    }
    if (item.isSandbox) sandboxQueriesCount += 1;
  }

  const mappedBuyers: DiscoveredBuyerRecord[] = (
    (buyers || []) as Array<Record<string, unknown>>
  ).map((b) => ({
    id: String(b.id),
    organizationId: String(b.organization_id),
    providerName: String(b.provider_name),
    externalSourceId: b.external_source_id ? String(b.external_source_id) : null,
    isFixtureSample: Boolean(b.is_fixture_sample),
    hsCode: String(b.hs_code),
    productDescription: b.product_description ? String(b.product_description) : null,
    companyName: String(b.company_name),
    countryCode: b.country_code ? String(b.country_code) : null,
    city: b.city ? String(b.city) : null,
    website: b.website ? String(b.website) : null,
    contactName: b.contact_name ? String(b.contact_name) : null,
    contactEmail: b.contact_email ? String(b.contact_email) : null,
    contactPhone: b.contact_phone ? String(b.contact_phone) : null,
    verificationSource: String(b.verification_source),
    shipmentCount12m:
      typeof b.shipment_count_12m === "number" ? b.shipment_count_12m : null,
    importStatus:
      (b.import_status as DiscoveredBuyerRecord["importStatus"]) || "new",
    importedCompanyId: b.imported_company_id ? String(b.imported_company_id) : null,
    importedContactId: b.imported_contact_id ? String(b.imported_contact_id) : null,
    createdAt: String(b.created_at),
  }));

  return {
    providerStatus: getTradeProviderStatus(),
    discoveredBuyers: mappedBuyers,
    quotaLedger: mappedLedger,
    quotaSummary: {
      totalQueries: mappedLedger.length,
      totalUnitsUsed,
      monthUnitsUsed,
      sandboxQueriesCount,
    },
  };
}

export async function searchAndRecordBuyers(params: {
  organizationId: string;
  userId: string;
  hsCode: string;
  countryCode?: string;
  productKeyword?: string;
  useSandboxPreview: boolean;
}): Promise<{ searchResult: TradeSearchResult; insertedCount: number }> {
  const searchResult = await executeTradeBuyerSearch({
    hsCode: params.hsCode,
    countryCode: params.countryCode,
    productKeyword: params.productKeyword,
    useSandboxPreview: params.useSandboxPreview,
  });

  const supabase = await createClient();

  // Log query execution in append-only quota ledger when either live or sandbox ran
  if (searchResult.providerConfigured || searchResult.isSandboxMode) {
    await supabase.from("discovery_quota_ledger").insert({
      organization_id: params.organizationId,
      provider_name: searchResult.providerName,
      hs_code: params.hsCode,
      target_country_code: params.countryCode || null,
      units_consumed: searchResult.unitsConsumed,
      results_returned: searchResult.candidates.length,
      is_sandbox: searchResult.isSandboxMode,
      executed_by: params.userId,
    });
  }

  let insertedCount = 0;
  if (searchResult.candidates.length > 0) {
    const { data: existing } = await supabase
      .from("discovered_buyers")
      .select("company_name, hs_code")
      .eq("organization_id", params.organizationId);

    const existingKeys = new Set(
      ((existing || []) as Array<Record<string, unknown>>).map(
        (r) =>
          `${String(r.company_name).trim().toLowerCase()}::${String(r.hs_code).trim()}`
      )
    );

    const toInsert = searchResult.candidates
      .filter(
        (c) =>
          !existingKeys.has(
            `${c.companyName.trim().toLowerCase()}::${c.hsCode.trim()}`
          )
      )
      .map((c) => ({
        organization_id: params.organizationId,
        provider_name: searchResult.providerName,
        external_source_id: c.externalSourceId,
        is_fixture_sample: c.isFixtureSample,
        hs_code: c.hsCode,
        product_description: c.productDescription,
        company_name: c.companyName,
        country_code: c.countryCode,
        city: c.city,
        website: c.website,
        contact_name: c.contactName,
        contact_email: c.contactEmail,
        contact_phone: c.contactPhone,
        verification_source: c.verificationSource,
        shipment_count_12m: c.shipmentCount12m,
        import_status: "new",
        discovered_by: params.userId,
      }));

    if (toInsert.length > 0) {
      const { error: iErr } = await supabase.from("discovered_buyers").insert(toInsert);
      if (iErr) throw new Error(`Failed to store discovered prospects: ${iErr.message}`);
      insertedCount = toInsert.length;
    }
  }

  return { searchResult, insertedCount };
}

export async function addManualDiscoveredBuyer(params: {
  organizationId: string;
  userId: string;
  hsCode: string;
  companyName: string;
  countryCode?: string | null;
  city?: string | null;
  website?: string | null;
  productDescription?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  verificationSource: string;
}): Promise<string> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("discovered_buyers")
    .insert({
      organization_id: params.organizationId,
      provider_name: "manual_verified_manifest",
      is_fixture_sample: false,
      hs_code: params.hsCode,
      product_description: params.productDescription || null,
      company_name: params.companyName,
      country_code: params.countryCode || null,
      city: params.city || null,
      website: params.website || null,
      contact_name: params.contactName || null,
      contact_email: params.contactEmail || null,
      contact_phone: params.contactPhone || null,
      verification_source: params.verificationSource,
      import_status: "new",
      discovered_by: params.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Failed to record verified trade buyer: ${error?.message}`);
  }

  return String(data.id);
}

/**
 * Duplicate-checked CRM import for a discovered buyer prospect.
 * Never auto-merges or overwrites existing companies or contacts.
 * Note: Imported contacts remain `pending` consent until explicitly opted in.
 */
export async function importDiscoveredBuyerToCrm(params: {
  organizationId: string;
  userId: string;
  discoveredBuyerId: string;
  resolution: "auto_check" | "skip" | "link_existing_company" | "create_new";
  targetCompanyId?: string;
}): Promise<{
  status: "duplicate_review_required" | "imported" | "skipped";
  companyDuplicates: DuplicateCompanyCandidate[];
  contactDuplicates: DuplicateContactMatch[];
  importedCompanyId?: string;
  importedContactId?: string | null;
}> {
  const supabase = await createClient();

  const { data: buyer, error: bErr } = await supabase
    .from("discovered_buyers")
    .select("*")
    .eq("organization_id", params.organizationId)
    .eq("id", params.discoveredBuyerId)
    .single();

  if (bErr || !buyer) {
    throw new Error("Discovered buyer prospect not found in this organization.");
  }

  if (params.resolution === "skip") {
    await supabase
      .from("discovered_buyers")
      .update({ import_status: "skipped" })
      .eq("organization_id", params.organizationId)
      .eq("id", params.discoveredBuyerId);

    return {
      status: "skipped",
      companyDuplicates: [],
      contactDuplicates: [],
    };
  }

  // Always check duplicates in caller's organization
  const { data: existingCompanies } = await supabase
    .from("external_companies")
    .select("id, name, country_code, website")
    .eq("organization_id", params.organizationId)
    .is("archived_at", null);

  const companyDuplicates = findCompanyDuplicateMatches(
    String(buyer.company_name),
    buyer.website ? String(buyer.website) : null,
    ((existingCompanies || []) as Array<Record<string, unknown>>).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      country_code: c.country_code ? String(c.country_code) : null,
      website: c.website ? String(c.website) : null,
    }))
  );

  const contactDuplicates = await checkDuplicateContacts(params.organizationId, {
    email: buyer.contact_email ? String(buyer.contact_email) : undefined,
    phone: buyer.contact_phone ? String(buyer.contact_phone) : undefined,
    fullName: buyer.contact_name ? String(buyer.contact_name) : undefined,
    companyName: String(buyer.company_name),
  });

  if (
    params.resolution === "auto_check" &&
    (companyDuplicates.length > 0 || contactDuplicates.length > 0)
  ) {
    await supabase
      .from("discovered_buyers")
      .update({ import_status: "duplicate_review_required" })
      .eq("organization_id", params.organizationId)
      .eq("id", params.discoveredBuyerId);

    return {
      status: "duplicate_review_required",
      companyDuplicates,
      contactDuplicates,
    };
  }

  // Protect live CRM tables from synthetic sandbox fixture pollution
  if (Boolean(buyer.is_fixture_sample)) {
    throw new Error(
      "Sandbox Schema Fixtures are isolated previews and cannot be imported into live CRM Companies/Contacts. Add a verified trade prospect manually or connect a live TradeDataProvider."
    );
  }

  let resolvedCompanyId: string;

  if (params.resolution === "link_existing_company" && params.targetCompanyId) {
    const { data: targetCo, error: tcErr } = await supabase
      .from("external_companies")
      .select("id")
      .eq("organization_id", params.organizationId)
      .eq("id", params.targetCompanyId)
      .single();

    if (tcErr || !targetCo) {
      throw new Error("Target existing company not found in your organization.");
    }
    resolvedCompanyId = String(targetCo.id);
  } else {
    const { data: newCo, error: ncErr } = await supabase
      .from("external_companies")
      .insert({
        organization_id: params.organizationId,
        name: String(buyer.company_name).trim(),
        website: buyer.website ? String(buyer.website).trim() : null,
        country_code: buyer.country_code ? String(buyer.country_code) : null,
        city: buyer.city ? String(buyer.city) : null,
        industry: buyer.product_description
          ? String(buyer.product_description).slice(0, 120)
          : `HS ${String(buyer.hs_code)}`,
      })
      .select("id")
      .single();

    if (ncErr || !newCo) {
      throw new Error(`Failed to create CRM company: ${ncErr?.message}`);
    }
    resolvedCompanyId = String(newCo.id);
  }

  let createdContactId: string | null = null;
  const contactName =
    buyer.contact_name && String(buyer.contact_name).trim().length > 0
      ? String(buyer.contact_name).trim()
      : `${String(buyer.company_name).trim()} Procurement Desk`;

  const { data: newContact, error: nctErr } = await supabase
    .from("contacts")
    .insert({
      organization_id: params.organizationId,
      external_company_id: resolvedCompanyId,
      assigned_to: params.userId,
      created_by: params.userId,
      full_name: contactName,
      job_title: "Procurement / Trade Buyer",
      email: buyer.contact_email ? String(buyer.contact_email).trim() : null,
      phone: buyer.contact_phone ? String(buyer.contact_phone).trim() : null,
      website: buyer.website ? String(buyer.website).trim() : null,
      country_code: buyer.country_code ? String(buyer.country_code) : null,
      city: buyer.city ? String(buyer.city) : null,
      lead_source: "outbound",
      lead_source_detail: `HS ${String(buyer.hs_code)} • ${String(buyer.verification_source)}`,
      status: "new",
      notes: `Imported from Verified Buyer Discovery (HS ${String(buyer.hs_code)}). Consent Status: pending — verify explicit opt-in before outreach.`,
    })
    .select("id")
    .single();

  if (nctErr || !newContact) {
    throw new Error(`Company created, but failed to create contact: ${nctErr?.message}`);
  }
  createdContactId = String(newContact.id);

  await supabase
    .from("discovered_buyers")
    .update({
      import_status: "imported",
      imported_company_id: resolvedCompanyId,
      imported_contact_id: createdContactId,
    })
    .eq("organization_id", params.organizationId)
    .eq("id", params.discoveredBuyerId);

  return {
    status: "imported",
    companyDuplicates,
    contactDuplicates,
    importedCompanyId: resolvedCompanyId,
    importedContactId: createdContactId,
  };
}
