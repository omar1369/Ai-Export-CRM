import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { BuyingPriority, UpsertBuyerBriefInput } from "@/lib/validation/buyer-briefs";

export interface BuyerBriefItemRecord {
  id: string;
  buyerBriefId: string;
  knowledgeItemId: string | null;
  skuCode: string | null;
  productName: string;
  qualityGrade: string | null;
  specifications: string | null;
  packagingFormat: string | null;
  packSize: string | null;
  unitsPerCase: number | null;
  labelLanguage: string | null;
  initialOrderQty: number | null;
  initialQtyUnit: string | null;
  annualVolumeQty: number | null;
  annualVolumeUnit: string | null;
  forecastNotes: string | null;
  targetPriceValue: number | null;
  targetPriceCurrency: string | null;
  lineNotes: string | null;
  sortOrder: number;
}

export interface BuyerBriefRecord {
  id: string;
  organizationId: string;
  dealId: string;
  contactId: string | null;
  title: string;
  destinationCountry: string | null;
  destinationPort: string | null;
  requestedIncoterm: string | null;
  requestedShippingTiming: string | null;
  currentSupplier: string | null;
  reasonForSwitch: string | null;
  buyingPriority: BuyingPriority;
  missingInfo: string[];
  generalNotes: string | null;
  ownerUserId: string;
  ownerName: string | null;
  nextAction: string | null;
  nextActionDueAt: string | null;
  items: BuyerBriefItemRecord[];
  createdAt: string;
  updatedAt: string;
}

function normalizeIsoTimestamp(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  const trimmed = val.trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T17:00:00.000Z`)
    : new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export async function getBuyerBriefByDealId(
  orgId: string,
  dealId: string
): Promise<BuyerBriefRecord | null> {
  const supabase = await createClient();

  const { data: brief, error } = await supabase
    .from("buyer_briefs")
    .select(
      `
      id,
      organization_id,
      deal_id,
      contact_id,
      title,
      destination_country,
      destination_port,
      requested_incoterm,
      requested_shipping_timing,
      current_supplier,
      reason_for_switch,
      buying_priority,
      missing_info,
      general_notes,
      owner_user_id,
      next_action,
      next_action_due_at,
      created_at,
      updated_at,
      owner:profiles!buyer_briefs_owner_user_id_fkey (full_name)
    `
    )
    .eq("organization_id", orgId)
    .eq("deal_id", dealId)
    .maybeSingle();

  if (error || !brief) {
    return null;
  }

  const { data: itemsData } = await supabase
    .from("buyer_brief_items")
    .select("*")
    .eq("organization_id", orgId)
    .eq("buyer_brief_id", brief.id)
    .order("sort_order", { ascending: true });

  const b = brief as unknown as Record<string, unknown>;
  const owner = b.owner as { full_name?: string } | null | undefined;

  const items: BuyerBriefItemRecord[] = (
    (itemsData || []) as unknown as Array<Record<string, unknown>>
  ).map((it) => ({
    id: String(it.id),
    buyerBriefId: String(it.buyer_brief_id),
    knowledgeItemId: it.knowledge_item_id ? String(it.knowledge_item_id) : null,
    skuCode: it.sku_code ? String(it.sku_code) : null,
    productName: String(it.product_name),
    qualityGrade: it.quality_grade ? String(it.quality_grade) : null,
    specifications: it.specifications ? String(it.specifications) : null,
    packagingFormat: it.packaging_format ? String(it.packaging_format) : null,
    packSize: it.pack_size ? String(it.pack_size) : null,
    unitsPerCase: it.units_per_case !== null && it.units_per_case !== undefined ? Number(it.units_per_case) : null,
    labelLanguage: it.label_language ? String(it.label_language) : null,
    initialOrderQty:
      it.initial_order_qty !== null && it.initial_order_qty !== undefined
        ? Number(it.initial_order_qty)
        : null,
    initialQtyUnit: it.initial_qty_unit ? String(it.initial_qty_unit) : null,
    annualVolumeQty:
      it.annual_volume_qty !== null && it.annual_volume_qty !== undefined
        ? Number(it.annual_volume_qty)
        : null,
    annualVolumeUnit: it.annual_volume_unit ? String(it.annual_volume_unit) : null,
    forecastNotes: it.forecast_notes ? String(it.forecast_notes) : null,
    targetPriceValue:
      it.target_price_value !== null && it.target_price_value !== undefined
        ? Number(it.target_price_value)
        : null,
    targetPriceCurrency: it.target_price_currency ? String(it.target_price_currency) : null,
    lineNotes: it.line_notes ? String(it.line_notes) : null,
    sortOrder: Number(it.sort_order) || 0,
  }));

  return {
    id: String(b.id),
    organizationId: String(b.organization_id),
    dealId: String(b.deal_id),
    contactId: b.contact_id ? String(b.contact_id) : null,
    title: String(b.title),
    destinationCountry: b.destination_country ? String(b.destination_country) : null,
    destinationPort: b.destination_port ? String(b.destination_port) : null,
    requestedIncoterm: b.requested_incoterm ? String(b.requested_incoterm) : null,
    requestedShippingTiming: b.requested_shipping_timing
      ? String(b.requested_shipping_timing)
      : null,
    currentSupplier: b.current_supplier ? String(b.current_supplier) : null,
    reasonForSwitch: b.reason_for_switch ? String(b.reason_for_switch) : null,
    buyingPriority: (b.buying_priority as BuyingPriority) || "medium",
    missingInfo: Array.isArray(b.missing_info) ? (b.missing_info as string[]) : [],
    generalNotes: b.general_notes ? String(b.general_notes) : null,
    ownerUserId: String(b.owner_user_id),
    ownerName: owner?.full_name || null,
    nextAction: b.next_action ? String(b.next_action) : null,
    nextActionDueAt: b.next_action_due_at ? String(b.next_action_due_at) : null,
    items,
    createdAt: String(b.created_at),
    updatedAt: String(b.updated_at),
  };
}

export async function upsertBuyerBriefForDeal(
  orgId: string,
  userId: string,
  callerRole: Role,
  dealId: string,
  input: UpsertBuyerBriefInput
): Promise<BuyerBriefRecord> {
  const supabase = await createClient();

  const { data: deal, error: dealErr } = await supabase
    .from("deals")
    .select("id, owner_user_id, created_by")
    .eq("organization_id", orgId)
    .eq("id", dealId)
    .single();

  if (dealErr || !deal) {
    throw new Error("Deal not found or inaccessible in current organization.");
  }

  const isApprover = callerRole === "admin" || callerRole === "manager";
  const isOwner = deal.owner_user_id === userId || deal.created_by === userId;
  if (!isApprover && !isOwner) {
    throw new ForbiddenError("You can only modify buyer briefs for opportunities you own.");
  }

  const now = new Date().toISOString();
  const normalizedCountry =
    input.destination_country && input.destination_country.trim().length === 2
      ? input.destination_country.trim().toUpperCase()
      : null;

  const { data: upsertedBrief, error: briefErr } = await supabase
    .from("buyer_briefs")
    .upsert(
      {
        organization_id: orgId,
        deal_id: dealId,
        contact_id: input.contact_id || null,
        title: (input.title || "Export Buyer Brief").trim(),
        destination_country: normalizedCountry,
        destination_port: input.destination_port?.trim() || null,
        requested_incoterm: input.requested_incoterm?.trim().toUpperCase() || null,
        requested_shipping_timing: input.requested_shipping_timing?.trim() || null,
        current_supplier: input.current_supplier?.trim() || null,
        reason_for_switch: input.reason_for_switch?.trim() || null,
        buying_priority: input.buying_priority || "medium",
        missing_info: input.missing_info || [],
        general_notes: input.general_notes?.trim() || null,
        owner_user_id: deal.owner_user_id,
        next_action: input.next_action?.trim() || null,
        next_action_due_at: normalizeIsoTimestamp(input.next_action_due_at),
        created_by: userId,
        updated_at: now,
      },
      { onConflict: "organization_id,deal_id" }
    )
    .select("id")
    .single();

  if (briefErr || !upsertedBrief) {
    throw new Error(`Failed to save buyer brief: ${briefErr?.message || "Unknown error"}`);
  }

  // Replace multi-product line items cleanly inside this brief
  await supabase
    .from("buyer_brief_items")
    .delete()
    .eq("organization_id", orgId)
    .eq("buyer_brief_id", upsertedBrief.id);

  const itemsList = input.items || [];
  if (itemsList.length > 0) {
    const rows = itemsList.map((item, idx) => ({
      organization_id: orgId,
      buyer_brief_id: upsertedBrief.id,
      knowledge_item_id: item.knowledge_item_id || null,
      sku_code: item.sku_code?.trim() || null,
      product_name: item.product_name.trim(),
      quality_grade: item.quality_grade?.trim() || null,
      specifications: item.specifications?.trim() || null,
      packaging_format: item.packaging_format?.trim() || null,
      pack_size: item.pack_size?.trim() || null,
      units_per_case:
        item.units_per_case !== undefined && item.units_per_case !== null && Number(item.units_per_case) > 0
          ? Number(item.units_per_case)
          : null,
      label_language: item.label_language?.trim() || null,
      initial_order_qty:
        item.initial_order_qty !== undefined && item.initial_order_qty !== null
          ? Number(item.initial_order_qty)
          : null,
      initial_qty_unit: item.initial_qty_unit?.trim() || null,
      annual_volume_qty:
        item.annual_volume_qty !== undefined && item.annual_volume_qty !== null
          ? Number(item.annual_volume_qty)
          : null,
      annual_volume_unit: item.annual_volume_unit?.trim() || null,
      forecast_notes: item.forecast_notes?.trim() || null,
      target_price_value:
        item.target_price_value !== undefined && item.target_price_value !== null
          ? Number(item.target_price_value)
          : null,
      target_price_currency:
        item.target_price_currency && item.target_price_currency.trim().length === 3
          ? item.target_price_currency.trim().toUpperCase()
          : null,
      line_notes: item.line_notes?.trim() || null,
      sort_order: idx,
      updated_at: now,
    }));

    const { error: itemsErr } = await supabase.from("buyer_brief_items").insert(rows);
    if (itemsErr) {
      throw new Error(`Failed to save buyer brief product lines: ${itemsErr.message}`);
    }
  }

  const saved = await getBuyerBriefByDealId(orgId, dealId);
  if (!saved) {
    throw new Error("Failed to reload saved buyer brief.");
  }
  return saved;
}
