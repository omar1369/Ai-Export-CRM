import { createClient } from "@/lib/supabase/server";
import {
  Role,
  MemberPermissions,
  ForbiddenError,
  canViewInternalCosts,
  canConfirmPayments,
} from "@/lib/auth/authorization";
import { getQuotationById } from "@/lib/services/quotations";
import { roundCurrency, calculateLineItemTotals } from "@/lib/pricing/quotation-math";
import {
  ORDER_STATUS_LABELS,
  OrderStatus,
  PaymentSummaryStatus,
  SHIPMENT_SUMMARY_LABELS,
  ShipmentSummaryStatus,
} from "@/lib/validation/orders";

export interface OrderLineRecord {
  id: string;
  orderId: string;
  quotationLineItemId: string | null;
  artworkId: string | null;
  skuCode: string | null;
  productName: string;
  packagingFormat: string | null;
  packSize: string | null;
  unit: string;
  orderedQty: number;
  shippedQty: number;
  remainingQty: number;
  progressPct: number;
  unitPrice: number;
  discountPct: number;
  taxPct: number;
  internalUnitCost: number | null;
  lineTotal: number;
  sortOrder: number;
}

export interface OrderSummary {
  id: string;
  organizationId: string;
  dealId: string;
  dealName: string | null;
  companyName: string | null;
  contactName: string | null;
  quotationId: string | null;
  quoteNumber: string | null;
  orderNumber: string;
  customerPoRef: string | null;
  currencyCode: string;
  incoterm: string;
  namedPlace: string | null;
  totalAmount: number;
  orderStatus: OrderStatus;
  orderStatusLabel: string;
  shipmentSummaryStatus: ShipmentSummaryStatus;
  shipmentSummaryLabel: string;
  paymentSummaryStatus: PaymentSummaryStatus;
  confirmedProductionDate: string | null;
  confirmedDispatchDate: string | null;
  nextAction: string | null;
  ownerUserId: string;
  ownerName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDetail extends OrderSummary {
  quotationVersion: number | null;
  paymentTerms: string | null;
  notes: string | null;
  lines: OrderLineRecord[];
  shipmentCount: number;
}

function generateOrderNumber(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ORD-${ym}-${suffix}`;
}

export async function listOrders(
  orgId: string,
  filters: { dealId?: string; status?: string; search?: string } = {}
): Promise<OrderSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(
      `
      id,
      organization_id,
      deal_id,
      quotation_id,
      order_number,
      customer_po_ref,
      currency_code,
      incoterm,
      named_place,
      total_amount,
      order_status,
      shipment_summary_status,
      payment_summary_status,
      confirmed_production_date,
      confirmed_dispatch_date,
      next_action,
      owner_user_id,
      created_at,
      updated_at,
      deals (name, external_companies(name)),
      contacts (full_name),
      quotations (quote_number),
      owner:profiles!orders_owner_user_id_fkey (full_name)
    `
    )
    .eq("organization_id", orgId);

  if (filters.dealId) {
    query = query.eq("deal_id", filters.dealId);
  }
  if (filters.status && filters.status !== "all") {
    query = query.eq("order_status", filters.status);
  }

  query = query.order("updated_at", { ascending: false });
  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to list orders: ${error.message}`);
  }

  const term = filters.search?.trim().toLowerCase() || "";
  return ((data || []) as unknown as Array<Record<string, unknown>>)
    .map((row) => {
      const orderStatus = (row.order_status as OrderStatus) || "draft_order";
      const shipStatus =
        (row.shipment_summary_status as ShipmentSummaryStatus) || "not_started";
      const payStatus = (row.payment_summary_status as PaymentSummaryStatus) || "pending";
      const deal = row.deals as {
        name?: string;
        external_companies?: { name?: string } | null;
      } | null;
      const contact = row.contacts as { full_name?: string } | null;
      const quote = row.quotations as { quote_number?: string } | null;
      const owner = row.owner as { full_name?: string } | null;

      return {
        id: String(row.id),
        organizationId: String(row.organization_id),
        dealId: String(row.deal_id),
        dealName: deal?.name || null,
        companyName: deal?.external_companies?.name || null,
        contactName: contact?.full_name || null,
        quotationId: row.quotation_id ? String(row.quotation_id) : null,
        quoteNumber: quote?.quote_number || null,
        orderNumber: String(row.order_number),
        customerPoRef: row.customer_po_ref ? String(row.customer_po_ref) : null,
        currencyCode: String(row.currency_code || "USD"),
        incoterm: String(row.incoterm || "FOB"),
        namedPlace: row.named_place ? String(row.named_place) : null,
        totalAmount: Number(row.total_amount) || 0,
        orderStatus,
        orderStatusLabel: ORDER_STATUS_LABELS[orderStatus] || orderStatus,
        shipmentSummaryStatus: shipStatus,
        shipmentSummaryLabel: SHIPMENT_SUMMARY_LABELS[shipStatus] || shipStatus,
        paymentSummaryStatus: payStatus,
        confirmedProductionDate: row.confirmed_production_date
          ? String(row.confirmed_production_date)
          : null,
        confirmedDispatchDate: row.confirmed_dispatch_date
          ? String(row.confirmed_dispatch_date)
          : null,
        nextAction: row.next_action ? String(row.next_action) : null,
        ownerUserId: String(row.owner_user_id),
        ownerName: owner?.full_name || null,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      };
    })
    .filter((o) => {
      if (!term) return true;
      return (
        o.orderNumber.toLowerCase().includes(term) ||
        (o.customerPoRef || "").toLowerCase().includes(term) ||
        (o.dealName || "").toLowerCase().includes(term) ||
        (o.companyName || "").toLowerCase().includes(term)
      );
    });
}

export async function getOrderById(
  orgId: string,
  orderId: string,
  auth: { callerRole: Role; callerPermissions?: MemberPermissions | null }
): Promise<OrderDetail> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("orders")
    .select(
      `
      id,
      organization_id,
      deal_id,
      quotation_id,
      quotation_version,
      accepted_alternative_id,
      contact_id,
      external_company_id,
      order_number,
      customer_po_ref,
      currency_code,
      incoterm,
      named_place,
      payment_terms,
      total_amount,
      confirmed_production_date,
      confirmed_dispatch_date,
      order_status,
      shipment_summary_status,
      payment_summary_status,
      notes,
      next_action,
      owner_user_id,
      created_at,
      updated_at,
      deals (name, external_companies(name)),
      contacts (full_name),
      quotations (quote_number),
      owner:profiles!orders_owner_user_id_fkey (full_name)
    `
    )
    .eq("organization_id", orgId)
    .eq("id", orderId)
    .single();

  if (error || !row) {
    throw new Error("Order not found or inaccessible.");
  }

  const [{ data: linesData }, { data: shipmentsData }] = await Promise.all([
    supabase
      .from("order_line_items")
      .select("*")
      .eq("organization_id", orgId)
      .eq("order_id", orderId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("shipments")
      .select("id")
      .eq("organization_id", orgId)
      .eq("order_id", orderId),
  ]);

  const showCosts = canViewInternalCosts(auth.callerRole, auth.callerPermissions);
  const lines: OrderLineRecord[] = ((linesData || []) as unknown as Array<
    Record<string, unknown>
  >).map((l) => {
    const orderedQty = Number(l.ordered_qty) || 0;
    const shippedQty = Number(l.shipped_qty) || 0;
    const remainingQty = Math.max(0, roundCurrency(orderedQty - shippedQty));
    const progressPct =
      orderedQty > 0 ? Math.min(100, Math.round((shippedQty / orderedQty) * 100)) : 0;

    return {
      id: String(l.id),
      orderId,
      quotationLineItemId: l.quotation_line_item_id
        ? String(l.quotation_line_item_id)
        : null,
      artworkId: l.artwork_id ? String(l.artwork_id) : null,
      skuCode: l.sku_code ? String(l.sku_code) : null,
      productName: String(l.product_name),
      packagingFormat: l.packaging_format ? String(l.packaging_format) : null,
      packSize: l.pack_size ? String(l.pack_size) : null,
      unit: String(l.unit || "cartons"),
      orderedQty,
      shippedQty,
      remainingQty,
      progressPct,
      unitPrice: Number(l.unit_price) || 0,
      discountPct: Number(l.discount_pct) || 0,
      taxPct: Number(l.tax_pct) || 0,
      internalUnitCost:
        showCosts && l.internal_unit_cost !== null && l.internal_unit_cost !== undefined
          ? Number(l.internal_unit_cost)
          : null,
      lineTotal: Number(l.line_total) || 0,
      sortOrder: Number(l.sort_order) || 0,
    };
  });

  const orderStatus = (row.order_status as OrderStatus) || "draft_order";
  const shipStatus =
    (row.shipment_summary_status as ShipmentSummaryStatus) || "not_started";
  const payStatus = (row.payment_summary_status as PaymentSummaryStatus) || "pending";
  const deal = row.deals as {
    name?: string;
    external_companies?: { name?: string } | null;
  } | null;
  const contact = row.contacts as { full_name?: string } | null;
  const quote = row.quotations as { quote_number?: string } | null;
  const owner = row.owner as { full_name?: string } | null;

  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    dealId: String(row.deal_id),
    dealName: deal?.name || null,
    companyName: deal?.external_companies?.name || null,
    contactName: contact?.full_name || null,
    quotationId: row.quotation_id ? String(row.quotation_id) : null,
    quoteNumber: quote?.quote_number || null,
    quotationVersion: row.quotation_version ? Number(row.quotation_version) : null,
    orderNumber: String(row.order_number),
    customerPoRef: row.customer_po_ref ? String(row.customer_po_ref) : null,
    currencyCode: String(row.currency_code || "USD"),
    incoterm: String(row.incoterm || "FOB"),
    namedPlace: row.named_place ? String(row.named_place) : null,
    paymentTerms: row.payment_terms ? String(row.payment_terms) : null,
    totalAmount: Number(row.total_amount) || 0,
    orderStatus,
    orderStatusLabel: ORDER_STATUS_LABELS[orderStatus] || orderStatus,
    shipmentSummaryStatus: shipStatus,
    shipmentSummaryLabel: SHIPMENT_SUMMARY_LABELS[shipStatus] || shipStatus,
    paymentSummaryStatus: payStatus,
    confirmedProductionDate: row.confirmed_production_date
      ? String(row.confirmed_production_date)
      : null,
    confirmedDispatchDate: row.confirmed_dispatch_date
      ? String(row.confirmed_dispatch_date)
      : null,
    nextAction: row.next_action ? String(row.next_action) : null,
    notes: row.notes ? String(row.notes) : null,
    ownerUserId: String(row.owner_user_id),
    ownerName: owner?.full_name || null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    lines,
    shipmentCount: (shipmentsData || []).length,
  };
}

/**
 * Converts an Approved, Sent, or Accepted Quotation alternative into a Draft Order.
 * Requires explicit human invocation (never automatic).
 */
export async function createOrderFromQuotation(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  input: {
    quotation_id: string;
    alternative_id?: string | null;
    customer_po_ref?: string | null;
    confirmed_production_date?: string | null;
    confirmed_dispatch_date?: string | null;
    notes?: string | null;
  }
): Promise<OrderDetail> {
  const quote = await getQuotationById(orgId, input.quotation_id, {
    callerRole: "admin",
    callerPermissions: {
      canConfirmPayments: false,
      canViewInternalCosts: true,
      canApproveQuotations: false,
      maxDiscountPct: 100,
    },
  });

  if (!["approved", "sent", "accepted"].includes(quote.status)) {
    throw new Error(
      "Only Approved, Sent, or Accepted quotations can be converted into a Draft Order."
    );
  }

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (!isManagerOrAdmin && quote.ownerUserId !== userId) {
    throw new ForbiddenError("You can only create draft orders from your own quotations.");
  }

  const chosenAlt =
    quote.alternatives.find((a) => a.id === input.alternative_id) ||
    quote.alternatives.find((a) => a.isSelectedByBuyer) ||
    quote.alternatives[0];

  if (!chosenAlt || chosenAlt.lines.length === 0) {
    throw new Error("Selected quotation alternative has no product lines.");
  }

  const supabase = await createClient();
  const { data: deal } = await supabase
    .from("deals")
    .select("external_company_id")
    .eq("organization_id", orgId)
    .eq("id", quote.dealId)
    .maybeSingle();

  const orderNumber = generateOrderNumber();
  const { data: createdOrder, error } = await supabase
    .from("orders")
    .insert({
      organization_id: orgId,
      deal_id: quote.dealId,
      quotation_id: quote.id,
      quotation_version: quote.currentVersion,
      accepted_alternative_id: chosenAlt.id,
      contact_id: quote.contactId,
      external_company_id: deal?.external_company_id || null,
      order_number: orderNumber,
      customer_po_ref: input.customer_po_ref?.trim() || quote.acceptedPoRef || null,
      currency_code: quote.currencyCode,
      incoterm: quote.incoterm,
      named_place: quote.namedPlace,
      payment_terms: quote.paymentTerms,
      total_amount: chosenAlt.totals.grandTotal,
      confirmed_production_date: input.confirmed_production_date?.slice(0, 10) || null,
      confirmed_dispatch_date: input.confirmed_dispatch_date?.slice(0, 10) || null,
      order_status: "draft_order",
      shipment_summary_status: "not_started",
      payment_summary_status: "pending",
      notes: input.notes?.trim() || `Converted from ${quote.quoteNumber} v${quote.currentVersion} (${chosenAlt.label})`,
      owner_user_id: quote.ownerUserId,
      created_by: userId,
    })
    .select("id")
    .single();

  if (error || !createdOrder) {
    throw new Error(`Failed to create draft order: ${error?.message || "Unknown error"}`);
  }

  const lineInserts = chosenAlt.lines.map((line, idx) => ({
    organization_id: orgId,
    order_id: createdOrder.id,
    quotation_line_item_id: line.id,
    sku_code: line.skuCode,
    product_name: line.productName,
    packaging_format: line.packagingFormat,
    pack_size: line.packSize,
    unit: line.unit,
    ordered_qty: line.quantity,
    shipped_qty: 0,
    unit_price: line.unitPrice,
    discount_pct: line.discountPct,
    tax_pct: line.taxPct,
    internal_unit_cost: line.internalUnitCost,
    line_total: line.lineTotal,
    sort_order: idx,
  }));

  await supabase.from("order_line_items").insert(lineInserts);

  return getOrderById(orgId, createdOrder.id, { callerRole, callerPermissions });
}

export async function createManualOrder(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  input: {
    deal_id: string;
    contact_id?: string | null;
    customer_po_ref?: string | null;
    currency_code?: string;
    incoterm?: string;
    named_place?: string | null;
    payment_terms?: string | null;
    confirmed_production_date?: string | null;
    confirmed_dispatch_date?: string | null;
    notes?: string | null;
    lines: Array<{
      sku_code?: string | null;
      product_name: string;
      packaging_format?: string | null;
      pack_size?: string | null;
      unit?: string;
      ordered_qty: number;
      unit_price: number;
      discount_pct?: number;
      tax_pct?: number;
      artwork_id?: string | null;
    }>;
  }
): Promise<OrderDetail> {
  const supabase = await createClient();
  const { data: deal, error: dealErr } = await supabase
    .from("deals")
    .select("id, owner_user_id, created_by, external_company_id")
    .eq("organization_id", orgId)
    .eq("id", input.deal_id)
    .single();

  if (dealErr || !deal) {
    throw new Error("Opportunity deal not found in this organization.");
  }

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (!isManagerOrAdmin && deal.owner_user_id !== userId && deal.created_by !== userId) {
    throw new ForbiddenError("You can only create orders for opportunities you own.");
  }

  const computedLines = input.lines.map((line, idx) => {
    const math = calculateLineItemTotals({
      quantity: line.ordered_qty,
      unitPrice: line.unit_price,
      discountPct: line.discount_pct || 0,
      taxPct: line.tax_pct || 0,
    });
    return {
      sku_code: line.sku_code?.trim() || null,
      product_name: line.product_name.trim(),
      packaging_format: line.packaging_format?.trim() || null,
      pack_size: line.pack_size?.trim() || null,
      unit: line.unit?.trim() || "cartons",
      ordered_qty: line.ordered_qty,
      shipped_qty: 0,
      unit_price: line.unit_price,
      discount_pct: line.discount_pct || 0,
      tax_pct: line.tax_pct || 0,
      line_total: math.lineTotal,
      artwork_id: line.artwork_id || null,
      sort_order: idx,
    };
  });

  const totalAmount = roundCurrency(
    computedLines.reduce((sum, l) => sum + l.line_total, 0)
  );

  const { data: created, error } = await supabase
    .from("orders")
    .insert({
      organization_id: orgId,
      deal_id: input.deal_id,
      contact_id: input.contact_id || null,
      external_company_id: deal.external_company_id || null,
      order_number: generateOrderNumber(),
      customer_po_ref: input.customer_po_ref?.trim() || null,
      currency_code: (input.currency_code || "USD").toUpperCase(),
      incoterm: (input.incoterm || "FOB").toUpperCase(),
      named_place: input.named_place?.trim() || null,
      payment_terms: input.payment_terms?.trim() || null,
      total_amount: totalAmount,
      confirmed_production_date: input.confirmed_production_date?.slice(0, 10) || null,
      confirmed_dispatch_date: input.confirmed_dispatch_date?.slice(0, 10) || null,
      order_status: "draft_order",
      shipment_summary_status: "not_started",
      payment_summary_status: "pending",
      notes: input.notes?.trim() || null,
      owner_user_id: deal.owner_user_id || userId,
      created_by: userId,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(`Failed to create order: ${error?.message || "Unknown error"}`);
  }

  await supabase.from("order_line_items").insert(
    computedLines.map((l) => ({
      organization_id: orgId,
      order_id: created.id,
      ...l,
    }))
  );

  return getOrderById(orgId, created.id, { callerRole, callerPermissions });
}

export async function updateOrder(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  orderId: string,
  input: {
    order_status?: OrderStatus;
    payment_summary_status?: PaymentSummaryStatus;
    customer_po_ref?: string | null;
    confirmed_production_date?: string | null;
    confirmed_dispatch_date?: string | null;
    next_action?: string | null;
    notes?: string | null;
  }
): Promise<OrderDetail> {
  const existing = await getOrderById(orgId, orderId, { callerRole, callerPermissions });
  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  const isFinance = callerRole === "finance" || canConfirmPayments(callerRole, callerPermissions);
  const isLogistics = callerRole === "logistics";

  if (!isManagerOrAdmin && !isFinance && !isLogistics && existing.ownerUserId !== userId) {
    throw new ForbiddenError("You can only modify orders you own.");
  }

  if (
    input.payment_summary_status !== undefined &&
    input.payment_summary_status !== existing.paymentSummaryStatus &&
    !canConfirmPayments(callerRole, callerPermissions)
  ) {
    throw new ForbiddenError(
      "Only Finance or an authorized Administrator can change order payment confirmation status."
    );
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("orders")
    .update({
      order_status: input.order_status ?? existing.orderStatus,
      payment_summary_status:
        input.payment_summary_status ?? existing.paymentSummaryStatus,
      customer_po_ref:
        input.customer_po_ref !== undefined
          ? input.customer_po_ref?.trim() || null
          : existing.customerPoRef,
      confirmed_production_date:
        input.confirmed_production_date !== undefined
          ? input.confirmed_production_date?.slice(0, 10) || null
          : existing.confirmedProductionDate,
      confirmed_dispatch_date:
        input.confirmed_dispatch_date !== undefined
          ? input.confirmed_dispatch_date?.slice(0, 10) || null
          : existing.confirmedDispatchDate,
      next_action:
        input.next_action !== undefined
          ? input.next_action?.trim() || null
          : existing.nextAction,
      notes:
        input.notes !== undefined ? input.notes?.trim() || null : existing.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", orderId);

  if (error) {
    throw new Error(`Failed to update order: ${error.message}`);
  }

  return getOrderById(orgId, orderId, { callerRole, callerPermissions });
}
