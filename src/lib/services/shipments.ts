import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError, canPublishKnowledge } from "@/lib/auth/authorization";
import { roundCurrency } from "@/lib/pricing/quotation-math";
import {
  MILESTONE_STATUS_LABELS,
  MilestoneStatus,
  SHIPMENT_STATUS_LABELS,
  ShipmentStatus,
  TransportMode,
  UPDATE_SOURCE_LABELS,
  UpdateSource,
} from "@/lib/validation/orders";

export interface MilestoneStepTemplate {
  key: string;
  label: string;
  responsibleParty?: string | null;
}

export const DEFAULT_EXPORT_MILESTONES: MilestoneStepTemplate[] = [
  { key: "ready_at_factory", label: "Ready at factory", responsibleParty: "Operations" },
  {
    key: "dispatched_from_factory",
    label: "Dispatched from factory",
    responsibleParty: "Logistics",
  },
  {
    key: "arrived_at_port",
    label: "Arrived at terminal / port",
    responsibleParty: "Freight Forwarder",
  },
  {
    key: "loaded_departed",
    label: "Loaded / departed",
    responsibleParty: "Carrier / Forwarder",
  },
  {
    key: "arrived_at_destination",
    label: "Arrived at destination",
    responsibleParty: "Destination Agent",
  },
  { key: "delivered", label: "Delivered", responsibleParty: "Buyer / Consignee" },
];

export interface MilestoneHistoryRecord {
  id: string;
  milestoneId: string;
  shipmentId: string;
  previousStatus: string | null;
  newStatus: string | null;
  previousEstimatedDate: string | null;
  newEstimatedDate: string | null;
  previousActualDate: string | null;
  newActualDate: string | null;
  delayReason: string | null;
  updateSource: UpdateSource;
  note: string | null;
  updatedBy: string;
  updaterName: string | null;
  createdAt: string;
}

export interface ShipmentMilestoneRecord {
  id: string;
  shipmentId: string;
  milestoneKey: string;
  label: string;
  sortOrder: number;
  status: MilestoneStatus;
  statusLabel: string;
  originalPlannedDate: string | null;
  latestEstimatedDate: string | null;
  actualDate: string | null;
  delayReason: string | null;
  responsibleParty: string | null;
  nextAction: string | null;
  updateSource: UpdateSource;
  updateSourceLabel: string;
  updatedAt: string;
  history: MilestoneHistoryRecord[];
}

export interface ShipmentRecord {
  id: string;
  organizationId: string;
  orderId: string;
  orderNumber: string | null;
  dealId: string | null;
  dealName: string | null;
  shipmentNumber: string;
  transportMode: TransportMode;
  carrierName: string | null;
  bookingOrBlNumber: string | null;
  containerNumber: string | null;
  originPort: string | null;
  destinationPort: string | null;
  shipmentStatus: ShipmentStatus;
  shipmentStatusLabel: string;
  originalPlannedEtd: string | null;
  latestEstimatedEtd: string | null;
  originalPlannedEta: string | null;
  latestEstimatedEta: string | null;
  actualDepartureDate: string | null;
  actualDeliveryDate: string | null;
  allocatedLines: Array<{
    orderLineItemId: string;
    productName: string;
    skuCode: string | null;
    unit: string;
    allocatedQty: number;
  }>;
  updateSource: UpdateSource;
  responsibleParty: string | null;
  nextAction: string | null;
  delayReason: string | null;
  notes: string | null;
  isStaleUpdate: boolean;
  milestones: ShipmentMilestoneRecord[];
  ownerUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface MilestoneTemplateRecord {
  id: string;
  organizationId: string;
  name: string;
  transportMode: TransportMode;
  isDefault: boolean;
  steps: MilestoneStepTemplate[];
}

function generateShipmentNumber(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `SHP-${ym}-${suffix}`;
}

export async function listMilestoneTemplates(
  orgId: string
): Promise<MilestoneTemplateRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shipment_milestone_templates")
    .select("*")
    .eq("organization_id", orgId)
    .order("is_default", { ascending: false });

  if (error) {
    throw new Error(`Failed to load milestone templates: ${error.message}`);
  }

  return ((data || []) as unknown as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    organizationId: String(row.organization_id),
    name: String(row.name),
    transportMode: (row.transport_mode as TransportMode) || "sea",
    isDefault: Boolean(row.is_default),
    steps: Array.isArray(row.steps_json)
      ? (row.steps_json as Array<Record<string, unknown>>).map((s) => ({
          key: String(s.key || "step"),
          label: String(s.label || "Milestone"),
          responsibleParty: s.responsibleParty ? String(s.responsibleParty) : null,
        }))
      : [],
  }));
}

export async function createMilestoneTemplate(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    name: string;
    transport_mode: TransportMode;
    is_default?: boolean;
    steps: Array<{ key: string; label: string; responsible_party?: string | null }>;
  }
): Promise<MilestoneTemplateRecord> {
  if (!canPublishKnowledge(callerRole)) {
    throw new ForbiddenError(
      "Only Administrators or Trade Managers can configure shipment milestone templates."
    );
  }

  const supabase = await createClient();
  const stepsJson = input.steps.map((s) => ({
    key: s.key.trim(),
    label: s.label.trim(),
    responsibleParty: s.responsible_party?.trim() || null,
  }));

  const { data, error } = await supabase
    .from("shipment_milestone_templates")
    .insert({
      organization_id: orgId,
      name: input.name.trim(),
      transport_mode: input.transport_mode,
      is_default: Boolean(input.is_default),
      steps_json: stepsJson,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create template: ${error?.message || "Unknown error"}`);
  }

  return {
    id: String(data.id),
    organizationId: orgId,
    name: String(data.name),
    transportMode: data.transport_mode as TransportMode,
    isDefault: Boolean(data.is_default),
    steps: stepsJson,
  };
}

export async function listShipments(
  orgId: string,
  filters: { orderId?: string; dealId?: string; status?: string } = {}
): Promise<ShipmentRecord[]> {
  const supabase = await createClient();
  let query = supabase
    .from("shipments")
    .select(
      `
      *,
      orders (
        order_number,
        deal_id,
        deals (name)
      ),
      shipment_milestones (*)
    `
    )
    .eq("organization_id", orgId);

  if (filters.orderId) {
    query = query.eq("order_id", filters.orderId);
  }
  if (filters.status && filters.status !== "all") {
    query = query.eq("shipment_status", filters.status);
  }

  query = query.order("updated_at", { ascending: false });
  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch shipments: ${error.message}`);
  }

  const shipmentIds = ((data || []) as unknown as Array<Record<string, unknown>>).map(
    (r) => String(r.id)
  );
  let historyRows: Array<Record<string, unknown>> = [];
  if (shipmentIds.length > 0) {
    const { data: hData } = await supabase
      .from("milestone_date_history")
      .select(
        `
        *,
        updater:profiles!milestone_date_history_updated_by_fkey (full_name)
      `
      )
      .eq("organization_id", orgId)
      .in("shipment_id", shipmentIds)
      .order("created_at", { ascending: false });
    historyRows = (hData || []) as unknown as Array<Record<string, unknown>>;
  }

  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

  return ((data || []) as unknown as Array<Record<string, unknown>>)
    .map((row) => {
      const order = row.orders as {
        order_number?: string;
        deal_id?: string;
        deals?: { name?: string } | null;
      } | null;

      if (filters.dealId && order?.deal_id !== filters.dealId) {
        return null;
      }

      const rawMilestones = Array.isArray(row.shipment_milestones)
        ? (row.shipment_milestones as Array<Record<string, unknown>>)
        : [];
      const sortedMilestones = [...rawMilestones].sort(
        (a, b) => Number(a.sort_order) - Number(b.sort_order)
      );

      const milestones: ShipmentMilestoneRecord[] = sortedMilestones.map((m) => {
        const mStatus = (m.status as MilestoneStatus) || "pending";
        const mSource = (m.update_source as UpdateSource) || "manual";
        const mId = String(m.id);

        const mHistory: MilestoneHistoryRecord[] = historyRows
          .filter((h) => String(h.milestone_id) === mId)
          .map((h) => {
            const updater = h.updater as { full_name?: string } | null;
            const hSource = (h.update_source as UpdateSource) || "manual";
            return {
              id: String(h.id),
              milestoneId: mId,
              shipmentId: String(row.id),
              previousStatus: h.previous_status ? String(h.previous_status) : null,
              newStatus: h.new_status ? String(h.new_status) : null,
              previousEstimatedDate: h.previous_estimated_date
                ? String(h.previous_estimated_date)
                : null,
              newEstimatedDate: h.new_estimated_date
                ? String(h.new_estimated_date)
                : null,
              previousActualDate: h.previous_actual_date
                ? String(h.previous_actual_date)
                : null,
              newActualDate: h.new_actual_date ? String(h.new_actual_date) : null,
              delayReason: h.delay_reason ? String(h.delay_reason) : null,
              updateSource: hSource,
              note: h.note ? String(h.note) : null,
              updatedBy: String(h.updated_by),
              updaterName: updater?.full_name || null,
              createdAt: String(h.created_at),
            };
          });

        return {
          id: mId,
          shipmentId: String(row.id),
          milestoneKey: String(m.milestone_key),
          label: String(m.label),
          sortOrder: Number(m.sort_order) || 0,
          status: mStatus,
          statusLabel: MILESTONE_STATUS_LABELS[mStatus] || mStatus,
          originalPlannedDate: m.original_planned_date
            ? String(m.original_planned_date)
            : null,
          latestEstimatedDate: m.latest_estimated_date
            ? String(m.latest_estimated_date)
            : null,
          actualDate: m.actual_date ? String(m.actual_date) : null,
          delayReason: m.delay_reason ? String(m.delay_reason) : null,
          responsibleParty: m.responsible_party ? String(m.responsible_party) : null,
          nextAction: m.next_action ? String(m.next_action) : null,
          updateSource: mSource,
          updateSourceLabel: UPDATE_SOURCE_LABELS[mSource] || mSource,
          updatedAt: String(m.updated_at),
          history: mHistory,
        };
      });

      const sStatus = (row.shipment_status as ShipmentStatus) || "planned";
      const updatedMs = new Date(String(row.updated_at)).getTime();
      const isActive = sStatus !== "delivered" && sStatus !== "cancelled";
      const isStaleUpdate = isActive && updatedMs < sevenDaysAgoMs;

      return {
        id: String(row.id),
        organizationId: String(row.organization_id),
        orderId: String(row.order_id),
        orderNumber: order?.order_number || null,
        dealId: order?.deal_id || null,
        dealName: order?.deals?.name || null,
        shipmentNumber: String(row.shipment_number),
        transportMode: (row.transport_mode as TransportMode) || "sea",
        carrierName: row.carrier_name ? String(row.carrier_name) : null,
        bookingOrBlNumber: row.booking_or_bl_number
          ? String(row.booking_or_bl_number)
          : null,
        containerNumber: row.container_number ? String(row.container_number) : null,
        originPort: row.origin_port ? String(row.origin_port) : null,
        destinationPort: row.destination_port ? String(row.destination_port) : null,
        shipmentStatus: sStatus,
        shipmentStatusLabel: SHIPMENT_STATUS_LABELS[sStatus] || sStatus,
        originalPlannedEtd: row.original_planned_etd
          ? String(row.original_planned_etd)
          : null,
        latestEstimatedEtd: row.latest_estimated_etd
          ? String(row.latest_estimated_etd)
          : null,
        originalPlannedEta: row.original_planned_eta
          ? String(row.original_planned_eta)
          : null,
        latestEstimatedEta: row.latest_estimated_eta
          ? String(row.latest_estimated_eta)
          : null,
        actualDepartureDate: row.actual_departure_date
          ? String(row.actual_departure_date)
          : null,
        actualDeliveryDate: row.actual_delivery_date
          ? String(row.actual_delivery_date)
          : null,
        allocatedLines: Array.isArray(row.allocated_lines)
          ? (row.allocated_lines as ShipmentRecord["allocatedLines"])
          : [],
        updateSource: (row.update_source as UpdateSource) || "manual",
        responsibleParty: row.responsible_party ? String(row.responsible_party) : null,
        nextAction: row.next_action ? String(row.next_action) : null,
        delayReason: row.delay_reason ? String(row.delay_reason) : null,
        notes: row.notes ? String(row.notes) : null,
        isStaleUpdate,
        milestones,
        ownerUserId: String(row.owner_user_id),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      };
    })
    .filter((s): s is ShipmentRecord => s !== null);
}

/**
 * Creates a partial or full shipment linked to an Order, updates shipped line quantities
 * and independent `orders.shipment_summary_status`, and initializes milestones.
 */
export async function createShipment(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    order_id: string;
    template_id?: string | null;
    transport_mode?: TransportMode;
    carrier_name?: string | null;
    booking_or_bl_number?: string | null;
    container_number?: string | null;
    origin_port?: string | null;
    destination_port?: string | null;
    original_planned_etd?: string | null;
    original_planned_eta?: string | null;
    responsible_party?: string | null;
    next_action?: string | null;
    update_source?: UpdateSource;
    notes?: string | null;
    allocations: Array<{ order_line_item_id: string; allocated_qty: number }>;
  }
): Promise<ShipmentRecord> {
  const supabase = await createClient();

  const { data: order, error: ordErr } = await supabase
    .from("orders")
    .select("id, owner_user_id, order_status")
    .eq("organization_id", orgId)
    .eq("id", input.order_id)
    .single();

  if (ordErr || !order) {
    throw new Error("Order not found in this organization.");
  }

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (!isManagerOrAdmin && order.owner_user_id !== userId) {
    throw new ForbiddenError("You can only create shipments for orders you own.");
  }

  const { data: orderLinesData } = await supabase
    .from("order_line_items")
    .select("*")
    .eq("organization_id", orgId)
    .eq("order_id", input.order_id);

  const orderLines = (orderLinesData || []) as unknown as Array<Record<string, unknown>>;

  const allocatedSummary: ShipmentRecord["allocatedLines"] = [];
  const lineQuantityUpdates: Array<{ id: string; nextShippedQty: number }> = [];

  for (const alloc of input.allocations) {
    const line = orderLines.find((l) => String(l.id) === alloc.order_line_item_id);
    if (!line) {
      throw new Error("Allocated order line item not found.");
    }
    const orderedQty = Number(line.ordered_qty) || 0;
    const shippedQty = Number(line.shipped_qty) || 0;
    const remaining = roundCurrency(orderedQty - shippedQty);
    if (alloc.allocated_qty > remaining + 1e-6) {
      throw new Error(
        `Cannot allocate ${alloc.allocated_qty} for ${line.product_name}: only ${remaining} remaining.`
      );
    }

    allocatedSummary.push({
      orderLineItemId: String(line.id),
      productName: String(line.product_name),
      skuCode: line.sku_code ? String(line.sku_code) : null,
      unit: String(line.unit || "cartons"),
      allocatedQty: roundCurrency(alloc.allocated_qty),
    });

    lineQuantityUpdates.push({
      id: String(line.id),
      nextShippedQty: roundCurrency(shippedQty + alloc.allocated_qty),
    });
  }

  // Choose steps from tenant template or universal default 6-milestone blueprint
  let steps: MilestoneStepTemplate[] = DEFAULT_EXPORT_MILESTONES;
  if (input.template_id) {
    const templates = await listMilestoneTemplates(orgId);
    const chosen = templates.find((t) => t.id === input.template_id);
    if (chosen && chosen.steps.length > 0) {
      steps = chosen.steps;
    }
  }

  const { data: createdShipment, error: createErr } = await supabase
    .from("shipments")
    .insert({
      organization_id: orgId,
      order_id: input.order_id,
      template_id: input.template_id || null,
      shipment_number: generateShipmentNumber(),
      transport_mode: input.transport_mode || "sea",
      carrier_name: input.carrier_name?.trim() || null,
      booking_or_bl_number: input.booking_or_bl_number?.trim() || null,
      container_number: input.container_number?.trim() || null,
      origin_port: input.origin_port?.trim() || null,
      destination_port: input.destination_port?.trim() || null,
      shipment_status: "planned",
      original_planned_etd: input.original_planned_etd?.slice(0, 10) || null,
      latest_estimated_etd: input.original_planned_etd?.slice(0, 10) || null,
      original_planned_eta: input.original_planned_eta?.slice(0, 10) || null,
      latest_estimated_eta: input.original_planned_eta?.slice(0, 10) || null,
      allocated_lines: allocatedSummary,
      update_source: input.update_source || "manual",
      responsible_party: input.responsible_party?.trim() || null,
      next_action: input.next_action?.trim() || null,
      notes: input.notes?.trim() || null,
      owner_user_id: order.owner_user_id || userId,
      created_by: userId,
    })
    .select("id")
    .single();

  if (createErr || !createdShipment) {
    throw new Error(`Failed to create shipment: ${createErr?.message || "Unknown error"}`);
  }

  // Persist ordered line quantities & recompute independent shipment_summary_status
  for (const upd of lineQuantityUpdates) {
    await supabase
      .from("order_line_items")
      .update({ shipped_qty: upd.nextShippedQty })
      .eq("organization_id", orgId)
      .eq("id", upd.id);
  }

  const updatedTotals = orderLines.map((l) => {
    const patch = lineQuantityUpdates.find((u) => u.id === String(l.id));
    return {
      ordered: Number(l.ordered_qty) || 0,
      shipped: patch ? patch.nextShippedQty : Number(l.shipped_qty) || 0,
    };
  });

  const allFullyShipped = updatedTotals.every((t) => t.shipped >= t.ordered - 1e-6);
  const anyShipped = updatedTotals.some((t) => t.shipped > 0);
  const nextShipmentSummary = allFullyShipped
    ? "fully_shipped"
    : anyShipped
      ? "partially_shipped"
      : "not_started";

  await supabase
    .from("orders")
    .update({
      shipment_summary_status: nextShipmentSummary,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", input.order_id);

  // Initialize shipment milestones
  const milestoneInserts = steps.map((step, idx) => ({
    organization_id: orgId,
    shipment_id: createdShipment.id,
    milestone_key: step.key,
    label: step.label,
    sort_order: idx,
    status: "pending",
    original_planned_date:
      idx === 1 && input.original_planned_etd
        ? input.original_planned_etd.slice(0, 10)
        : idx === steps.length - 1 && input.original_planned_eta
          ? input.original_planned_eta.slice(0, 10)
          : null,
    responsible_party: step.responsibleParty || input.responsible_party?.trim() || null,
    update_source: input.update_source || "manual",
    updated_by: userId,
  }));

  await supabase.from("shipment_milestones").insert(milestoneInserts);

  const list = await listShipments(orgId, { orderId: input.order_id });
  const created = list.find((s) => s.id === createdShipment.id);
  if (!created) throw new Error("Failed to reload created shipment");
  return created;
}

/**
 * Updates a shipment milestone while strictly preserving existing `original_planned_date`
 * and appending an immutable `milestone_date_history` record.
 */
export async function updateShipmentMilestone(
  orgId: string,
  userId: string,
  callerRole: Role,
  shipmentId: string,
  milestoneId: string,
  input: {
    status?: MilestoneStatus;
    original_planned_date?: string | null;
    latest_estimated_date?: string | null;
    actual_date?: string | null;
    delay_reason?: string | null;
    responsible_party?: string | null;
    next_action?: string | null;
    update_source?: UpdateSource;
    note?: string | null;
  }
): Promise<ShipmentRecord> {
  const shipments = await listShipments(orgId);
  const shipment = shipments.find((s) => s.id === shipmentId);
  if (!shipment) {
    throw new Error("Shipment not found or inaccessible.");
  }

  const isManagerOrAdmin = callerRole === "admin" || callerRole === "manager";
  if (!isManagerOrAdmin && shipment.ownerUserId !== userId) {
    throw new ForbiddenError("You can only update milestones on shipments you own.");
  }

  const milestone = shipment.milestones.find((m) => m.id === milestoneId);
  if (!milestone) {
    throw new Error("Milestone not found on this shipment.");
  }

  const supabase = await createClient();
  const now = new Date().toISOString();

  // Original Planned Date immutability rule: only populate if currently unset!
  const preservedOriginalPlanned =
    milestone.originalPlannedDate ||
    (input.original_planned_date ? input.original_planned_date.slice(0, 10) : null);

  const nextStatus = input.status ?? milestone.status;
  const nextEst =
    input.latest_estimated_date !== undefined
      ? input.latest_estimated_date?.slice(0, 10) || null
      : milestone.latestEstimatedDate;
  const nextActual =
    input.actual_date !== undefined
      ? input.actual_date?.slice(0, 10) || null
      : milestone.actualDate;

  const { error: updErr } = await supabase
    .from("shipment_milestones")
    .update({
      status: nextStatus,
      original_planned_date: preservedOriginalPlanned,
      latest_estimated_date: nextEst,
      actual_date: nextActual,
      delay_reason:
        input.delay_reason !== undefined
          ? input.delay_reason?.trim() || null
          : milestone.delayReason,
      responsible_party:
        input.responsible_party !== undefined
          ? input.responsible_party?.trim() || null
          : milestone.responsibleParty,
      next_action:
        input.next_action !== undefined
          ? input.next_action?.trim() || null
          : milestone.nextAction,
      update_source: input.update_source || "manual",
      updated_by: userId,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", milestoneId);

  if (updErr) {
    throw new Error(`Failed to update milestone: ${updErr.message}`);
  }

  await supabase.from("milestone_date_history").insert({
    organization_id: orgId,
    milestone_id: milestoneId,
    shipment_id: shipmentId,
    previous_status: milestone.status,
    new_status: nextStatus,
    previous_estimated_date: milestone.latestEstimatedDate,
    new_estimated_date: nextEst,
    previous_actual_date: milestone.actualDate,
    new_actual_date: nextActual,
    delay_reason: input.delay_reason?.trim() || null,
    update_source: input.update_source || "manual",
    note: input.note?.trim() || null,
    updated_by: userId,
  });

  // Refresh parent shipment aggregate status if delivered/delayed
  const updatedList = await listShipments(orgId, { orderId: shipment.orderId });
  const reloaded = updatedList.find((s) => s.id === shipmentId);
  if (reloaded) {
    const hasDelayed = reloaded.milestones.some((m) => m.status === "delayed");
    const deliveredMilestone = reloaded.milestones.find(
      (m) => m.milestoneKey === "delivered"
    );
    let nextShipStatus: ShipmentStatus = reloaded.shipmentStatus;
    if (deliveredMilestone?.status === "completed") {
      nextShipStatus = "delivered";
    } else if (hasDelayed) {
      nextShipStatus = "delayed";
    } else if (
      reloaded.milestones.some(
        (m) =>
          (m.status === "completed" || m.status === "in_progress") &&
          m.milestoneKey !== "ready_at_factory"
      )
    ) {
      nextShipStatus = "in_transit";
    }

    if (nextShipStatus !== reloaded.shipmentStatus) {
      await supabase
        .from("shipments")
        .update({
          shipment_status: nextShipStatus,
          latest_estimated_eta:
            deliveredMilestone?.latestEstimatedDate || reloaded.latestEstimatedEta,
          actual_delivery_date:
            deliveredMilestone?.actualDate || reloaded.actualDeliveryDate,
          update_source: input.update_source || "manual",
          updated_at: now,
        })
        .eq("organization_id", orgId)
        .eq("id", shipmentId);
      reloaded.shipmentStatus = nextShipStatus;
      reloaded.shipmentStatusLabel =
        SHIPMENT_STATUS_LABELS[nextShipStatus] || nextShipStatus;
    }
    return reloaded;
  }

  throw new Error("Failed to reload updated shipment");
}
