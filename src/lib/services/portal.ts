import crypto from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { calculateAlternativeSummary, calculateLineItemTotals } from "@/lib/pricing/quotation-math";
import {
  CustomerQuotationPdfPayload,
  generateQuotationPdfBuffer,
} from "@/lib/pdf/quotation-pdf";
import { resolveCourierTrackingInfo } from "@/lib/integrations/courier-tracking";
import { COURIER_PROVIDERS, CourierProvider } from "@/lib/validation/samples";

export interface BuyerPortalLinkRecord {
  id: string;
  organizationId: string;
  dealId: string;
  label: string;
  isActive: boolean;
  expiresAt: string;
  revokedAt: string | null;
  lastAccessedAt: string | null;
  shareQuotations: boolean;
  shareArtworks: boolean;
  shareSamples: boolean;
  shareShipments: boolean;
  createdAt: string;
}

export interface BuyerSafeQuotationSummary {
  id: string;
  quoteNumber: string;
  version: number;
  statusLabel: string;
  currencyCode: string;
  incoterm: string;
  namedPlace: string | null;
  validityDate: string | null;
  paymentTerms: string | null;
  confirmedDispatchTiming: string | null;
  alternatives: Array<{
    id: string;
    label: string;
    grandTotal: number;
    lineCount: number;
  }>;
}

export interface BuyerSafeArtworkItem {
  id: string;
  productName: string;
  skuCode: string | null;
  packagingFormat: string | null;
  currentVersion: number;
  status: string;
  confirmedProductionDate: string | null;
  confirmedDispatchDate: string | null;
  latestFileName: string | null;
}

export interface BuyerSafeSampleItem {
  id: string;
  referenceCode: string;
  statusLabel: string;
  courierProvider: string;
  trackingNumber: string | null;
  trackingUrl: string | null;
  actualDispatchDate: string | null;
}

export interface BuyerSafeShipmentItem {
  id: string;
  shipmentNumber: string;
  orderNumber: string | null;
  transportMode: string;
  shipmentStatusLabel: string;
  originPort: string | null;
  destinationPort: string | null;
  latestEstimatedEta: string | null;
  milestones: Array<{
    label: string;
    status: string;
    originalPlannedDate: string | null;
    latestEstimatedDate: string | null;
    actualDate: string | null;
  }>;
}

export interface BuyerPortalPublicPayload {
  portalLabel: string;
  expiresAt: string;
  sellerName: string;
  sellerAddress: string | null;
  dealName: string;
  buyerCompanyName: string | null;
  quotations: BuyerSafeQuotationSummary[];
  artworks: BuyerSafeArtworkItem[];
  samples: BuyerSafeSampleItem[];
  shipments: BuyerSafeShipmentItem[];
}

export function hashPortalToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim(), "utf8").digest("hex");
}

/**
 * Pure buyer-safe field whitelist filter.
 * Strictly drops:
 * - Unapproved/draft/declined quotations
 * - Internal costs, COGS, markups, and margins
 * - Unapproved or internal-review artwork proofs
 * - Internal user emails, raw capture notes, and payment disputes
 */
export function buildBuyerSafePortalPayload(params: {
  link: {
    label: string;
    expiresAt: string;
    shareQuotations: boolean;
    shareArtworks: boolean;
    shareSamples: boolean;
    shareShipments: boolean;
  };
  sellerName: string;
  sellerAddress: string | null;
  dealName: string;
  buyerCompanyName: string | null;
  quotations: BuyerSafeQuotationSummary[];
  rawQuotationStatuses: Map<string, string>;
  artworks: BuyerSafeArtworkItem[];
  samples: BuyerSafeSampleItem[];
  shipments: BuyerSafeShipmentItem[];
}): BuyerPortalPublicPayload {
  const allowedQuotes = params.link.shareQuotations
    ? params.quotations.filter((q) =>
        ["approved", "sent", "accepted"].includes(
          params.rawQuotationStatuses.get(q.id) || ""
        )
      )
    : [];

  const allowedArtworks = params.link.shareArtworks
    ? params.artworks.filter((a) =>
        ["customer_review", "approved"].includes(a.status)
      )
    : [];

  return {
    portalLabel: params.link.label,
    expiresAt: params.link.expiresAt,
    sellerName: params.sellerName,
    sellerAddress: params.sellerAddress,
    dealName: params.dealName,
    buyerCompanyName: params.buyerCompanyName,
    quotations: allowedQuotes,
    artworks: allowedArtworks,
    samples: params.link.shareSamples ? params.samples : [],
    shipments: params.link.shareShipments ? params.shipments : [],
  };
}

export async function listPortalLinksForDeal(
  orgId: string,
  dealId: string
): Promise<BuyerPortalLinkRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("buyer_portal_links")
    .select(
      "id, organization_id, deal_id, label, is_active, expires_at, revoked_at, last_accessed_at, share_quotations, share_artworks, share_samples, share_shipments, created_at"
    )
    .eq("organization_id", orgId)
    .eq("deal_id", dealId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to list portal links: ${error.message}`);
  }

  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    organizationId: String(row.organization_id),
    dealId: String(row.deal_id),
    label: String(row.label),
    isActive: Boolean(row.is_active),
    expiresAt: String(row.expires_at),
    revokedAt: row.revoked_at ? String(row.revoked_at) : null,
    lastAccessedAt: row.last_accessed_at ? String(row.last_accessed_at) : null,
    shareQuotations: Boolean(row.share_quotations),
    shareArtworks: Boolean(row.share_artworks),
    shareSamples: Boolean(row.share_samples),
    shareShipments: Boolean(row.share_shipments),
    createdAt: String(row.created_at),
  }));
}

export async function createBuyerPortalLink(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    deal_id: string;
    contact_id?: string | null;
    label?: string;
    expires_in_days?: number;
    share_quotations?: boolean;
    share_artworks?: boolean;
    share_samples?: boolean;
    share_shipments?: boolean;
  }
): Promise<{ link: BuyerPortalLinkRecord; rawToken: string }> {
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

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (
    !isManagerOrAdmin &&
    deal.owner_user_id !== userId &&
    deal.created_by !== userId
  ) {
    throw new ForbiddenError(
      "You can only generate buyer portal links for opportunities you own."
    );
  }

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashPortalToken(rawToken);
  const days = Math.min(90, Math.max(1, input.expires_in_days || 14));
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const { data: inserted, error } = await supabase
    .from("buyer_portal_links")
    .insert({
      organization_id: orgId,
      deal_id: input.deal_id,
      contact_id: input.contact_id || null,
      token_hash: tokenHash,
      label: input.label?.trim() || "Buyer Deal Room",
      is_active: true,
      expires_at: expiresAt,
      share_quotations: input.share_quotations ?? true,
      share_artworks: input.share_artworks ?? true,
      share_samples: input.share_samples ?? true,
      share_shipments: input.share_shipments ?? true,
      created_by: userId,
    })
    .select(
      "id, organization_id, deal_id, label, is_active, expires_at, revoked_at, last_accessed_at, share_quotations, share_artworks, share_samples, share_shipments, created_at"
    )
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to create buyer portal link: ${error?.message || "Unknown error"}`);
  }

  return {
    rawToken,
    link: {
      id: String(inserted.id),
      organizationId: String(inserted.organization_id),
      dealId: String(inserted.deal_id),
      label: String(inserted.label),
      isActive: Boolean(inserted.is_active),
      expiresAt: String(inserted.expires_at),
      revokedAt: null,
      lastAccessedAt: null,
      shareQuotations: Boolean(inserted.share_quotations),
      shareArtworks: Boolean(inserted.share_artworks),
      shareSamples: Boolean(inserted.share_samples),
      shareShipments: Boolean(inserted.share_shipments),
      createdAt: String(inserted.created_at),
    },
  };
}

export async function revokeBuyerPortalLink(
  orgId: string,
  userId: string,
  callerRole: Role,
  linkId: string
): Promise<void> {
  const supabase = await createClient();
  const { data: link } = await supabase
    .from("buyer_portal_links")
    .select("id, created_by")
    .eq("organization_id", orgId)
    .eq("id", linkId)
    .single();

  if (!link) {
    throw new Error("Portal link not found.");
  }

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (!isManagerOrAdmin && link.created_by !== userId) {
    throw new ForbiddenError("You can only revoke portal links you created.");
  }

  await supabase
    .from("buyer_portal_links")
    .update({
      is_active: false,
      revoked_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", linkId);
}

async function resolveActiveLinkRow(rawToken: string) {
  if (!rawToken || rawToken.trim().length < 16) {
    return null;
  }

  const admin = createAdminClient();
  const tokenHash = hashPortalToken(rawToken);
  const { data: linkRow, error } = await admin
    .from("buyer_portal_links")
    .select("*")
    .eq("token_hash", tokenHash)
    .eq("is_active", true)
    .is("revoked_at", null)
    .maybeSingle();

  if (error || !linkRow) {
    return null;
  }

  if (new Date(String(linkRow.expires_at)).getTime() <= Date.now()) {
    return null;
  }

  return { admin, linkRow };
}

/**
 * Resolves a public buyer portal session by cryptographic token hash.
 * Strict isolation: queries are pinned to `(linkRow.organization_id, linkRow.deal_id)`
 * and sanitized through `buildBuyerSafePortalPayload`.
 */
export async function resolveBuyerPortalByToken(
  rawToken: string
): Promise<BuyerPortalPublicPayload | null> {
  const resolved = await resolveActiveLinkRow(rawToken);
  if (!resolved) return null;

  const { admin, linkRow } = resolved;
  const orgId = String(linkRow.organization_id);
  const dealId = String(linkRow.deal_id);

  await admin
    .from("buyer_portal_links")
    .update({ last_accessed_at: new Date().toISOString() })
    .eq("id", String(linkRow.id));

  const [{ data: orgRow }, { data: settingsRow }, { data: dealRow }] =
    await Promise.all([
      admin.from("organizations").select("name").eq("id", orgId).single(),
      admin
        .from("organization_settings")
        .select("seller_legal_name, seller_address")
        .eq("organization_id", orgId)
        .maybeSingle(),
      admin
        .from("deals")
        .select("name, external_companies(name)")
        .eq("organization_id", orgId)
        .eq("id", dealId)
        .single(),
    ]);

  if (!dealRow) return null;

  const [quotesRes, artworksRes, samplesRes, ordersRes] = await Promise.all([
    linkRow.share_quotations
      ? admin
          .from("quotations")
          .select(
            "id, quote_number, current_version, status, currency_code, incoterm, named_place, validity_date, payment_terms, confirmed_dispatch_timing"
          )
          .eq("organization_id", orgId)
          .eq("deal_id", dealId)
          .in("status", ["approved", "sent", "accepted"])
      : Promise.resolve({ data: [] }),
    linkRow.share_artworks
      ? admin
          .from("artworks")
          .select(
            "id, product_name, sku_code, packaging_format, current_version, status, confirmed_production_date, confirmed_dispatch_date, artwork_versions(version_number, file_name)"
          )
          .eq("organization_id", orgId)
          .eq("deal_id", dealId)
          .in("status", ["customer_review", "approved"])
      : Promise.resolve({ data: [] }),
    linkRow.share_samples
      ? admin
          .from("sample_requests")
          .select(
            "id, reference_code, status, courier_provider, tracking_number, actual_dispatch_date"
          )
          .eq("organization_id", orgId)
          .eq("deal_id", dealId)
          .neq("status", "cancelled")
      : Promise.resolve({ data: [] }),
    linkRow.share_shipments
      ? admin
          .from("orders")
          .select("id, order_number")
          .eq("organization_id", orgId)
          .eq("deal_id", dealId)
      : Promise.resolve({ data: [] }),
  ]);

  const rawQuoteRows = (quotesRes.data || []) as Array<Record<string, unknown>>;
  const quoteIds = rawQuoteRows.map((q) => String(q.id));
  let altsRows: Array<Record<string, unknown>> = [];
  let lineRows: Array<Record<string, unknown>> = [];
  let chargeRows: Array<Record<string, unknown>> = [];

  if (quoteIds.length > 0) {
    const [{ data: alts }, { data: lines }, { data: charges }] = await Promise.all([
      admin
        .from("quotation_alternatives")
        .select("id, quotation_id, version_number, label")
        .eq("organization_id", orgId)
        .in("quotation_id", quoteIds),
      admin
        .from("quotation_line_items")
        .select("alternative_id, quantity, unit_price, discount_pct, tax_pct")
        .eq("organization_id", orgId),
      admin
        .from("quotation_charges")
        .select("alternative_id, handling_status, is_required, amount")
        .eq("organization_id", orgId),
    ]);
    altsRows = (alts || []) as Array<Record<string, unknown>>;
    lineRows = (lines || []) as Array<Record<string, unknown>>;
    chargeRows = (charges || []) as Array<Record<string, unknown>>;
  }

  const rawQuotationStatuses = new Map<string, string>();
  const quotations: BuyerSafeQuotationSummary[] = rawQuoteRows.map((q) => {
    const qId = String(q.id);
    const ver = Number(q.current_version) || 1;
    rawQuotationStatuses.set(qId, String(q.status));

    const qAlts = altsRows
      .filter((a) => String(a.quotation_id) === qId && Number(a.version_number) === ver)
      .map((a) => {
        const altId = String(a.id);
        const aLines = lineRows.filter((l) => String(l.alternative_id) === altId);
        const aCharges = chargeRows.filter((c) => String(c.alternative_id) === altId);
        const summary = calculateAlternativeSummary({
          lines: aLines.map((l) => ({
            quantity: Number(l.quantity) || 0,
            unitPrice: Number(l.unit_price) || 0,
            discountPct: Number(l.discount_pct) || 0,
            taxPct: Number(l.tax_pct) || 0,
            internalUnitCost: null,
          })),
          charges: aCharges.map((c) => ({
            handlingStatus: (c.handling_status as "included" | "separate" | "excluded" | "awaiting_confirmation") || "excluded",
            isRequired: Boolean(c.is_required),
            amount: Number(c.amount) || 0,
          })),
          includeInternalCosts: false,
        });
        return {
          id: altId,
          label: String(a.label),
          grandTotal: summary.grandTotal,
          lineCount: aLines.length,
        };
      });

    return {
      id: qId,
      quoteNumber: String(q.quote_number),
      version: ver,
      statusLabel: String(q.status).replace(/_/g, " "),
      currencyCode: String(q.currency_code || "USD"),
      incoterm: String(q.incoterm || "FOB"),
      namedPlace: q.named_place ? String(q.named_place) : null,
      validityDate: q.validity_date ? String(q.validity_date) : null,
      paymentTerms: q.payment_terms ? String(q.payment_terms) : null,
      confirmedDispatchTiming: q.confirmed_dispatch_timing
        ? String(q.confirmed_dispatch_timing)
        : null,
      alternatives: qAlts,
    };
  });

  const artworks: BuyerSafeArtworkItem[] = (
    (artworksRes.data || []) as Array<Record<string, unknown>>
  ).map((a) => {
    const versions = Array.isArray(a.artwork_versions)
      ? (a.artwork_versions as Array<Record<string, unknown>>).sort(
          (x, y) => Number(y.version_number) - Number(x.version_number)
        )
      : [];
    return {
      id: String(a.id),
      productName: String(a.product_name),
      skuCode: a.sku_code ? String(a.sku_code) : null,
      packagingFormat: a.packaging_format ? String(a.packaging_format) : null,
      currentVersion: Number(a.current_version) || 1,
      status: String(a.status),
      confirmedProductionDate: a.confirmed_production_date
        ? String(a.confirmed_production_date)
        : null,
      confirmedDispatchDate: a.confirmed_dispatch_date
        ? String(a.confirmed_dispatch_date)
        : null,
      latestFileName: versions[0]?.file_name ? String(versions[0].file_name) : null,
    };
  });

  const samples: BuyerSafeSampleItem[] = (
    (samplesRes.data || []) as Array<Record<string, unknown>>
  ).map((s) => {
    const rawCourier = String(s.courier_provider || "manual");
    const courier: CourierProvider = COURIER_PROVIDERS.includes(rawCourier as CourierProvider)
      ? (rawCourier as CourierProvider)
      : "manual";
    const trackingNo = s.tracking_number ? String(s.tracking_number) : null;
    const tracking = resolveCourierTrackingInfo({
      provider: courier,
      trackingNumber: trackingNo,
    });
    return {
      id: String(s.id),
      referenceCode: String(s.reference_code),
      statusLabel: String(s.status).replace(/_/g, " "),
      courierProvider: courier,
      trackingNumber: trackingNo,
      trackingUrl: tracking.trackingUrl,
      actualDispatchDate: s.actual_dispatch_date
        ? String(s.actual_dispatch_date)
        : null,
    };
  });

  const orderRows = (ordersRes.data || []) as Array<Record<string, unknown>>;
  const orderIds = orderRows.map((o) => String(o.id));
  const shipments: BuyerSafeShipmentItem[] = [];

  if (orderIds.length > 0 && linkRow.share_shipments) {
    const { data: shipRows } = await admin
      .from("shipments")
      .select(
        "id, order_id, shipment_number, transport_mode, shipment_status, origin_port, destination_port, latest_estimated_eta, shipment_milestones(label, status, original_planned_date, latest_estimated_date, actual_date, sort_order)"
      )
      .eq("organization_id", orgId)
      .in("order_id", orderIds);

    for (const sr of (shipRows || []) as Array<Record<string, unknown>>) {
      const ord = orderRows.find((o) => String(o.id) === String(sr.order_id));
      const rawMs = Array.isArray(sr.shipment_milestones)
        ? ([...sr.shipment_milestones] as Array<Record<string, unknown>>).sort(
            (a, b) => Number(a.sort_order) - Number(b.sort_order)
          )
        : [];
      shipments.push({
        id: String(sr.id),
        shipmentNumber: String(sr.shipment_number),
        orderNumber: ord?.order_number ? String(ord.order_number) : null,
        transportMode: String(sr.transport_mode || "sea"),
        shipmentStatusLabel: String(sr.shipment_status || "planned").replace(
          /_/g,
          " "
        ),
        originPort: sr.origin_port ? String(sr.origin_port) : null,
        destinationPort: sr.destination_port ? String(sr.destination_port) : null,
        latestEstimatedEta: sr.latest_estimated_eta
          ? String(sr.latest_estimated_eta)
          : null,
        milestones: rawMs.map((m) => ({
          label: String(m.label),
          status: String(m.status),
          originalPlannedDate: m.original_planned_date
            ? String(m.original_planned_date)
            : null,
          latestEstimatedDate: m.latest_estimated_date
            ? String(m.latest_estimated_date)
            : null,
          actualDate: m.actual_date ? String(m.actual_date) : null,
        })),
      });
    }
  }

  const companyName = (
    dealRow.external_companies as { name?: string } | null
  )?.name || null;

  return buildBuyerSafePortalPayload({
    link: {
      label: String(linkRow.label),
      expiresAt: String(linkRow.expires_at),
      shareQuotations: Boolean(linkRow.share_quotations),
      shareArtworks: Boolean(linkRow.share_artworks),
      shareSamples: Boolean(linkRow.share_samples),
      shareShipments: Boolean(linkRow.share_shipments),
    },
    sellerName:
      settingsRow?.seller_legal_name || orgRow?.name || "Export Desk Partner",
    sellerAddress: settingsRow?.seller_address || null,
    dealName: String(dealRow.name),
    buyerCompanyName: companyName,
    quotations,
    rawQuotationStatuses,
    artworks,
    samples,
    shipments,
  });
}

export async function buildBuyerSafeQuotationPdf(
  rawToken: string,
  quotationId: string
): Promise<{ pdf: Buffer; filename: string } | null> {
  const resolved = await resolveActiveLinkRow(rawToken);
  if (!resolved || !resolved.linkRow.share_quotations) return null;

  const { admin, linkRow } = resolved;
  const orgId = String(linkRow.organization_id);
  const dealId = String(linkRow.deal_id);

  const { data: quote } = await admin
    .from("quotations")
    .select("*, deals(external_companies(name)), contacts(full_name)")
    .eq("organization_id", orgId)
    .eq("deal_id", dealId)
    .eq("id", quotationId)
    .in("status", ["approved", "sent", "accepted"])
    .maybeSingle();

  if (!quote) return null;

  const currentVersion = Number(quote.current_version) || 1;
  const [{ data: alts }, { data: lines }, { data: charges }] = await Promise.all([
    admin
      .from("quotation_alternatives")
      .select("*")
      .eq("organization_id", orgId)
      .eq("quotation_id", quotationId)
      .eq("version_number", currentVersion)
      .order("sort_order", { ascending: true }),
    admin
      .from("quotation_line_items")
      .select("*")
      .eq("organization_id", orgId)
      .order("sort_order", { ascending: true }),
    admin
      .from("quotation_charges")
      .select("*")
      .eq("organization_id", orgId)
      .order("sort_order", { ascending: true }),
  ]);

  const rawSeller =
    (quote.seller_header_snapshot as Record<string, unknown> | null) || {};
  const payload: CustomerQuotationPdfPayload = {
    quoteNumber: String(quote.quote_number),
    version: currentVersion,
    statusLabel: String(quote.status).replace(/_/g, " "),
    currencyCode: String(quote.currency_code || "USD"),
    validityDate: quote.validity_date ? String(quote.validity_date) : null,
    incoterm: String(quote.incoterm || "FOB"),
    namedPlace: quote.named_place ? String(quote.named_place) : null,
    paymentTerms: quote.payment_terms ? String(quote.payment_terms) : null,
    confirmedDispatchTiming: quote.confirmed_dispatch_timing
      ? String(quote.confirmed_dispatch_timing)
      : null,
    exclusions: quote.exclusions ? String(quote.exclusions) : null,
    buyerName:
      (quote.contacts as { full_name?: string } | null)?.full_name || "Buyer",
    companyName:
      (
        quote.deals as {
          external_companies?: { name?: string } | null;
        } | null
      )?.external_companies?.name || null,
    sellerHeader: {
      legalName: String(rawSeller.legalName || "Seller Workspace"),
      taxId: rawSeller.taxId ? String(rawSeller.taxId) : null,
      address: rawSeller.address ? String(rawSeller.address) : null,
      bankDetails: rawSeller.bankDetails ? String(rawSeller.bankDetails) : null,
    },
    alternatives: ((alts || []) as Array<Record<string, unknown>>).map((alt) => {
      const altId = String(alt.id);
      const aLines = ((lines || []) as Array<Record<string, unknown>>).filter(
        (l) => String(l.alternative_id) === altId
      );
      const aCharges = ((charges || []) as Array<Record<string, unknown>>).filter(
        (c) => String(c.alternative_id) === altId
      );
      const totals = calculateAlternativeSummary({
        lines: aLines.map((l) => ({
          quantity: Number(l.quantity) || 0,
          unitPrice: Number(l.unit_price) || 0,
          discountPct: Number(l.discount_pct) || 0,
          taxPct: Number(l.tax_pct) || 0,
          internalUnitCost: null,
        })),
        charges: aCharges.map((c) => ({
          handlingStatus: (c.handling_status as "included" | "separate" | "excluded" | "awaiting_confirmation") || "excluded",
          isRequired: Boolean(c.is_required),
          amount: Number(c.amount) || 0,
        })),
        includeInternalCosts: false,
      });

      return {
        label: String(alt.label),
        notes: alt.notes ? String(alt.notes) : null,
        lines: aLines.map((l) => {
          const lineCalc = calculateLineItemTotals({
            quantity: Number(l.quantity) || 0,
            unitPrice: Number(l.unit_price) || 0,
            discountPct: Number(l.discount_pct) || 0,
            taxPct: Number(l.tax_pct) || 0,
            internalUnitCost: null,
          });
          return {
            skuCode: l.sku_code ? String(l.sku_code) : null,
            productName: String(l.product_name),
            packagingFormat: l.packaging_format ? String(l.packaging_format) : null,
            packSize: l.pack_size ? String(l.pack_size) : null,
            certifications: l.certifications ? String(l.certifications) : null,
            quantity: Number(l.quantity) || 0,
            unit: String(l.unit || "cartons"),
            unitPrice: Number(l.unit_price) || 0,
            discountPct: Number(l.discount_pct) || 0,
            taxPct: Number(l.tax_pct) || 0,
            lineTotal: lineCalc.lineTotal,
          };
        }),
        charges: aCharges.map((c) => ({
          label: String(c.label),
          handlingStatus: String(c.handling_status),
          amount: Number(c.amount) || 0,
        })),
        totals: {
          subtotalGross: totals.subtotalGross,
          totalDiscounts: totals.totalDiscounts,
          netMerchandiseTotal: totals.netMerchandiseTotal,
          totalTaxes: totals.totalTaxes,
          separateChargesTotal: totals.separateChargesTotal,
          grandTotal: totals.grandTotal,
          maxDiscountPct: totals.maxDiscountPct,
          hasUnresolvedRequiredCharges: totals.hasUnresolvedRequiredCharges,
          unresolvedRequiredChargesCount: totals.unresolvedRequiredChargesCount,
        },
      };
    }),
  };

  return {
    pdf: generateQuotationPdfBuffer(payload),
    filename: `${payload.quoteNumber}_v${payload.version}.pdf`,
  };
}

export async function getBuyerSafeArtworkSignedUrl(
  rawToken: string,
  artworkId: string
): Promise<string | null> {
  const resolved = await resolveActiveLinkRow(rawToken);
  if (!resolved || !resolved.linkRow.share_artworks) return null;

  const { admin, linkRow } = resolved;
  const orgId = String(linkRow.organization_id);
  const dealId = String(linkRow.deal_id);

  const { data: art } = await admin
    .from("artworks")
    .select("id, current_version, artwork_versions(version_number, storage_path)")
    .eq("organization_id", orgId)
    .eq("deal_id", dealId)
    .eq("id", artworkId)
    .in("status", ["customer_review", "approved"])
    .maybeSingle();

  if (!art) return null;

  const versions = Array.isArray(art.artwork_versions)
    ? (art.artwork_versions as Array<Record<string, unknown>>).sort(
        (a, b) => Number(b.version_number) - Number(a.version_number)
      )
    : [];
  const latestPath = versions[0]?.storage_path
    ? String(versions[0].storage_path)
    : null;
  if (!latestPath) return null;

  const { data: signed } = await admin.storage
    .from("artwork-files")
    .createSignedUrl(latestPath, 300);

  return signed?.signedUrl || null;
}
