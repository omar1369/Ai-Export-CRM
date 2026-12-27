import { createClient } from "@/lib/supabase/server";
import {
  Role,
  MemberPermissions,
  ForbiddenError,
  canConfirmPayments,
} from "@/lib/auth/authorization";
import { roundCurrency } from "@/lib/pricing/quotation-math";
import {
  INSTALMENT_STATUS_LABELS,
  INSTALMENT_TRIGGER_LABELS,
  InstalmentStatus,
  InstalmentTriggerType,
  PaymentEventType,
} from "@/lib/validation/payments";
import { PaymentSummaryStatus } from "@/lib/validation/orders";

export interface PaymentEventRecord {
  id: string;
  instalmentId: string;
  orderId: string;
  eventType: PaymentEventType;
  amount: number | null;
  currencyCode: string;
  referenceCode: string | null;
  note: string | null;
  actorUserId: string;
  actorName: string | null;
  createdAt: string;
}

export interface PaymentInstalmentRecord {
  id: string;
  scheduleId: string;
  orderId: string;
  orderNumber: string | null;
  customerPoRef: string | null;
  dealId: string | null;
  dealName: string | null;
  companyName: string | null;
  lastReconciliationDate: string | null;
  instalmentLabel: string;
  triggerType: InstalmentTriggerType;
  triggerLabel: string;
  dueDate: string | null;
  currencyCode: string;
  expectedAmount: number;
  customerReportedAmount: number | null;
  customerReportedAt: string | null;
  customerReference: string | null;
  financeConfirmedAmount: number | null;
  financeConfirmedAt: string | null;
  financeConfirmedByName: string | null;
  financeConfirmationReference: string | null;
  outstandingAmount: number;
  isOverdue: boolean;
  overdueDays: number;
  status: InstalmentStatus;
  statusLabel: string;
  sortOrder: number;
  events: PaymentEventRecord[];
}

export interface CurrencyVisibilitySummary {
  currencyCode: string;
  totalScheduled: number;
  confirmedReceived: number;
  customerReportedPending: number;
  outstandingTotal: number;
  overdueTotal: number;
  overdueCount: number;
  pendingVerificationCount: number;
}

export interface PaymentLedgerResult {
  currencySummaries: CurrencyVisibilitySummary[];
  instalments: PaymentInstalmentRecord[];
}

function diffDaysIso(dueIso: string, todayIso: string): number {
  const dueMs = new Date(`${dueIso.slice(0, 10)}T00:00:00Z`).getTime();
  const todayMs = new Date(`${todayIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) return 0;
  return Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24));
}

/**
 * Pure per-currency payment visibility aggregator.
 * Strictly isolates currencies (e.g. USD vs EUR are never mixed or summed together)
 * and clearly separates Customer-Reported, Confirmed Received, Outstanding, and Overdue.
 */
export function computeCurrencyBuckets(
  instalments: Array<{
    currencyCode: string;
    expectedAmount: number;
    customerReportedAmount: number | null;
    financeConfirmedAmount: number | null;
    status: InstalmentStatus;
    isOverdue: boolean;
  }>
): CurrencyVisibilitySummary[] {
  const byCurrency = new Map<string, CurrencyVisibilitySummary>();

  for (const item of instalments) {
    if (item.status === "cancelled") continue;

    const code = (item.currencyCode || "USD").toUpperCase();
    let bucket = byCurrency.get(code);
    if (!bucket) {
      bucket = {
        currencyCode: code,
        totalScheduled: 0,
        confirmedReceived: 0,
        customerReportedPending: 0,
        outstandingTotal: 0,
        overdueTotal: 0,
        overdueCount: 0,
        pendingVerificationCount: 0,
      };
      byCurrency.set(code, bucket);
    }

    const confirmed = item.financeConfirmedAmount || 0;
    const outstanding = Math.max(0, roundCurrency(item.expectedAmount - confirmed));

    bucket.totalScheduled = roundCurrency(bucket.totalScheduled + item.expectedAmount);
    bucket.confirmedReceived = roundCurrency(bucket.confirmedReceived + confirmed);
    bucket.outstandingTotal = roundCurrency(bucket.outstandingTotal + outstanding);

    if (item.status === "customer_reported") {
      bucket.customerReportedPending = roundCurrency(
        bucket.customerReportedPending + (item.customerReportedAmount || item.expectedAmount)
      );
      bucket.pendingVerificationCount += 1;
    }

    if (item.isOverdue && outstanding > 0) {
      bucket.overdueTotal = roundCurrency(bucket.overdueTotal + outstanding);
      bucket.overdueCount += 1;
    }
  }

  return Array.from(byCurrency.values()).sort((a, b) =>
    a.currencyCode.localeCompare(b.currencyCode)
  );
}

async function recomputeOrderPaymentSummary(
  orgId: string,
  orderId: string
): Promise<void> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("payment_instalments")
    .select("expected_amount, finance_confirmed_amount, status, due_date")
    .eq("organization_id", orgId)
    .eq("order_id", orderId);

  const active = ((rows || []) as Array<Record<string, unknown>>).filter(
    (r) => String(r.status) !== "cancelled"
  );
  if (active.length === 0) return;

  const todayIso = new Date().toISOString().slice(0, 10);
  let totalExpected = 0;
  let totalConfirmed = 0;
  let anyOverdue = false;

  for (const r of active) {
    const exp = Number(r.expected_amount) || 0;
    const conf = Number(r.finance_confirmed_amount) || 0;
    totalExpected += exp;
    totalConfirmed += conf;
    const rem = exp - conf;
    const due = r.due_date ? String(r.due_date).slice(0, 10) : null;
    if (rem > 0.01 && due && due < todayIso) {
      anyOverdue = true;
    }
  }

  let nextStatus: PaymentSummaryStatus = "pending";
  if (totalConfirmed >= totalExpected - 0.01 && totalExpected > 0) {
    nextStatus = "paid";
  } else if (anyOverdue) {
    nextStatus = "overdue";
  } else if (totalConfirmed > 0) {
    nextStatus = "partial";
  }

  const { error: orderUpdateError } = await supabase
    .from("orders")
    .update({
      payment_summary_status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", orderId);

  if (orderUpdateError) {
    throw new Error(
      `Failed to synchronize order payment summary status: ${orderUpdateError.message}`
    );
  }
}

export async function listPaymentLedger(
  orgId: string,
  filters: { orderId?: string; status?: string; search?: string } = {}
): Promise<PaymentLedgerResult> {
  const supabase = await createClient();

  let query = supabase
    .from("payment_instalments")
    .select(
      `
      *,
      order_payment_schedules (last_reconciliation_date),
      orders (
        order_number,
        customer_po_ref,
        deal_id,
        deals (name, external_companies(name))
      ),
      confirmer:profiles!payment_instalments_finance_confirmed_by_fkey (full_name)
    `
    )
    .eq("organization_id", orgId);

  if (filters.orderId) {
    query = query.eq("order_id", filters.orderId);
  }
  if (filters.status && filters.status !== "all" && filters.status !== "overdue") {
    query = query.eq("status", filters.status);
  }

  query = query.order("due_date", { ascending: true, nullsFirst: false });
  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to load payment ledger: ${error.message}`);
  }

  const instalmentIds = ((data || []) as unknown as Array<Record<string, unknown>>).map(
    (r) => String(r.id)
  );
  let eventsRows: Array<Record<string, unknown>> = [];
  if (instalmentIds.length > 0) {
    const { data: evData } = await supabase
      .from("payment_events")
      .select(
        `
        *,
        actor:profiles!payment_events_actor_user_id_fkey (full_name)
      `
      )
      .eq("organization_id", orgId)
      .in("instalment_id", instalmentIds)
      .order("created_at", { ascending: false });
    eventsRows = (evData || []) as unknown as Array<Record<string, unknown>>;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const term = filters.search?.trim().toLowerCase() || "";

  const mapped: PaymentInstalmentRecord[] = ((data || []) as unknown as Array<
    Record<string, unknown>
  >)
    .map((row) => {
      const id = String(row.id);
      const status = (row.status as InstalmentStatus) || "scheduled";
      const triggerType = (row.trigger_type as InstalmentTriggerType) || "custom_date";
      const expectedAmount = Number(row.expected_amount) || 0;
      const financeConfirmedAmount =
        row.finance_confirmed_amount !== null && row.finance_confirmed_amount !== undefined
          ? Number(row.finance_confirmed_amount)
          : null;
      const outstandingAmount = Math.max(
        0,
        roundCurrency(expectedAmount - (financeConfirmedAmount || 0))
      );
      const dueDate = row.due_date ? String(row.due_date).slice(0, 10) : null;
      const overdueDays =
        dueDate && status !== "verified_paid" && status !== "cancelled" && outstandingAmount > 0
          ? Math.max(0, diffDaysIso(dueDate, todayIso))
          : 0;
      const isOverdue = overdueDays > 0;

      const schedule = row.order_payment_schedules as {
        last_reconciliation_date?: string | null;
      } | null;
      const order = row.orders as {
        order_number?: string;
        customer_po_ref?: string | null;
        deal_id?: string | null;
        deals?: {
          name?: string;
          external_companies?: { name?: string } | null;
        } | null;
      } | null;
      const confirmer = row.confirmer as { full_name?: string } | null;

      const events: PaymentEventRecord[] = eventsRows
        .filter((ev) => String(ev.instalment_id) === id)
        .map((ev) => {
          const actor = ev.actor as { full_name?: string } | null;
          return {
            id: String(ev.id),
            instalmentId: id,
            orderId: String(ev.order_id),
            eventType: ev.event_type as PaymentEventType,
            amount: ev.amount !== null && ev.amount !== undefined ? Number(ev.amount) : null,
            currencyCode: String(ev.currency_code || "USD"),
            referenceCode: ev.reference_code ? String(ev.reference_code) : null,
            note: ev.note ? String(ev.note) : null,
            actorUserId: String(ev.actor_user_id),
            actorName: actor?.full_name || null,
            createdAt: String(ev.created_at),
          };
        });

      return {
        id,
        scheduleId: String(row.schedule_id),
        orderId: String(row.order_id),
        orderNumber: order?.order_number || null,
        customerPoRef: order?.customer_po_ref || null,
        dealId: order?.deal_id || null,
        dealName: order?.deals?.name || null,
        companyName: order?.deals?.external_companies?.name || null,
        lastReconciliationDate: schedule?.last_reconciliation_date || null,
        instalmentLabel: String(row.instalment_label),
        triggerType,
        triggerLabel: INSTALMENT_TRIGGER_LABELS[triggerType] || triggerType,
        dueDate,
        currencyCode: String(row.currency_code || "USD").toUpperCase(),
        expectedAmount,
        customerReportedAmount:
          row.customer_reported_amount !== null &&
          row.customer_reported_amount !== undefined
            ? Number(row.customer_reported_amount)
            : null,
        customerReportedAt: row.customer_reported_at
          ? String(row.customer_reported_at)
          : null,
        customerReference: row.customer_reference
          ? String(row.customer_reference)
          : null,
        financeConfirmedAmount,
        financeConfirmedAt: row.finance_confirmed_at
          ? String(row.finance_confirmed_at)
          : null,
        financeConfirmedByName: confirmer?.full_name || null,
        financeConfirmationReference: row.finance_confirmation_reference
          ? String(row.finance_confirmation_reference)
          : null,
        outstandingAmount,
        isOverdue,
        overdueDays,
        status,
        statusLabel: INSTALMENT_STATUS_LABELS[status] || status,
        sortOrder: Number(row.sort_order) || 0,
        events,
      };
    })
    .filter((i) => {
      if (filters.status === "overdue" && !i.isOverdue) return false;
      if (!term) return true;
      return (
        (i.orderNumber || "").toLowerCase().includes(term) ||
        (i.customerPoRef || "").toLowerCase().includes(term) ||
        (i.dealName || "").toLowerCase().includes(term) ||
        (i.companyName || "").toLowerCase().includes(term) ||
        i.instalmentLabel.toLowerCase().includes(term)
      );
    });

  return {
    currencySummaries: computeCurrencyBuckets(mapped),
    instalments: mapped,
  };
}

export async function createOrderPaymentSchedule(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  input: {
    order_id: string;
    last_reconciliation_date?: string | null;
    reconciliation_notes?: string | null;
    instalments: Array<{
      instalment_label: string;
      trigger_type?: InstalmentTriggerType;
      due_date?: string | null;
      expected_amount: number;
    }>;
  }
): Promise<PaymentLedgerResult> {
  const supabase = await createClient();
  const { data: order, error: ordErr } = await supabase
    .from("orders")
    .select("id, currency_code, owner_user_id")
    .eq("organization_id", orgId)
    .eq("id", input.order_id)
    .single();

  if (ordErr || !order) {
    throw new Error("Order not found in this organization.");
  }

  const isPrivileged =
    callerRole === "admin" ||
    callerRole === "manager" ||
    canConfirmPayments(callerRole, callerPermissions);

  if (!isPrivileged && order.owner_user_id !== userId) {
    throw new ForbiddenError("You can only create payment schedules for orders you own.");
  }

  const currencyCode = String(order.currency_code || "USD").toUpperCase();
  const totalScheduledAmount = roundCurrency(
    input.instalments.reduce((sum, i) => sum + Number(i.expected_amount || 0), 0)
  );

  const { data: schedule, error: schedErr } = await supabase
    .from("order_payment_schedules")
    .insert({
      organization_id: orgId,
      order_id: input.order_id,
      currency_code: currencyCode,
      total_scheduled_amount: totalScheduledAmount,
      last_reconciliation_date: input.last_reconciliation_date?.slice(0, 10) || null,
      reconciliation_notes: input.reconciliation_notes?.trim() || null,
      created_by: userId,
    })
    .select("id")
    .single();

  if (schedErr || !schedule) {
    throw new Error(`Failed to create payment schedule: ${schedErr?.message || "Unknown error"}`);
  }

  const instalmentInserts = input.instalments.map((item, idx) => ({
    organization_id: orgId,
    schedule_id: schedule.id,
    order_id: input.order_id,
    instalment_label: item.instalment_label.trim(),
    trigger_type: item.trigger_type || "custom_date",
    due_date: item.due_date ? item.due_date.slice(0, 10) : null,
    currency_code: currencyCode,
    expected_amount: roundCurrency(item.expected_amount),
    status: "scheduled",
    sort_order: idx,
  }));

  const { data: createdInstalments, error: instErr } = await supabase
    .from("payment_instalments")
    .insert(instalmentInserts)
    .select("id, expected_amount, instalment_label");

  if (instErr) {
    throw new Error(`Failed to create instalments: ${instErr.message}`);
  }

  if (createdInstalments && createdInstalments.length > 0) {
    await supabase.from("payment_events").insert(
      createdInstalments.map((inst) => ({
        organization_id: orgId,
        instalment_id: inst.id,
        order_id: input.order_id,
        event_type: "created",
        amount: inst.expected_amount,
        currency_code: currencyCode,
        note: `Scheduled instalment: ${inst.instalment_label}`,
        actor_user_id: userId,
      }))
    );
  }

  await recomputeOrderPaymentSummary(orgId, input.order_id);
  return listPaymentLedger(orgId, { orderId: input.order_id });
}

/**
 * Allows an account owner or team member to record "Customer reported payment sent".
 * Explicitly does NOT confirm funds received.
 */
export async function reportCustomerPaymentSent(
  orgId: string,
  userId: string,
  callerRole: Role,
  instalmentId: string,
  input: {
    reported_amount: number;
    customer_reference?: string | null;
    note?: string | null;
  }
): Promise<PaymentInstalmentRecord> {
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("payment_instalments")
    .select("*, orders(owner_user_id)")
    .eq("organization_id", orgId)
    .eq("id", instalmentId)
    .single();

  if (error || !row) {
    throw new Error("Payment instalment not found.");
  }

  const orderOwner = (row.orders as { owner_user_id?: string } | null)?.owner_user_id;
  if (
    callerRole === "employee" &&
    orderOwner &&
    orderOwner !== userId
  ) {
    throw new ForbiddenError(
      "You can only report customer payment notices for orders you own."
    );
  }

  if (row.status === "verified_paid" || row.status === "cancelled") {
    throw new Error(`Cannot report customer transfer when status is ${row.status}.`);
  }

  const now = new Date().toISOString();
  await supabase
    .from("payment_instalments")
    .update({
      customer_reported_amount: roundCurrency(input.reported_amount),
      customer_reported_at: now,
      customer_reported_by: userId,
      customer_reference: input.customer_reference?.trim() || null,
      status: row.status === "partially_paid" ? "partially_paid" : "customer_reported",
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", instalmentId);

  await supabase.from("payment_events").insert({
    organization_id: orgId,
    instalment_id: instalmentId,
    order_id: String(row.order_id),
    event_type: "customer_reported_sent",
    amount: roundCurrency(input.reported_amount),
    currency_code: String(row.currency_code || "USD"),
    reference_code: input.customer_reference?.trim() || null,
    note: input.note?.trim() || "Customer reported transfer sent (pending Finance confirmation).",
    actor_user_id: userId,
  });

  const ledger = await listPaymentLedger(orgId, { orderId: String(row.order_id) });
  const updated = ledger.instalments.find((i) => i.id === instalmentId);
  if (!updated) throw new Error("Failed to reload updated instalment");
  return updated;
}

/**
 * STRICT FINANCE GATE: Only Finance role or Admin with `canConfirmPayments` can
 * confirm funds received in bank/remittance.
 */
export async function confirmPaymentReceived(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  instalmentId: string,
  input: {
    confirmed_amount: number;
    finance_confirmation_reference: string;
    reconciliation_date?: string | null;
    note?: string | null;
  }
): Promise<PaymentInstalmentRecord> {
  if (!canConfirmPayments(callerRole, callerPermissions)) {
    throw new ForbiddenError(
      "Only Finance or an authorized Administrator can confirm funds received."
    );
  }

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("payment_instalments")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", instalmentId)
    .single();

  if (error || !row) {
    throw new Error("Payment instalment not found.");
  }

  const prevConfirmed = Number(row.finance_confirmed_amount) || 0;
  const nextConfirmed = roundCurrency(prevConfirmed + input.confirmed_amount);
  const expected = Number(row.expected_amount) || 0;
  const nextStatus: InstalmentStatus =
    nextConfirmed >= expected - 0.01 ? "verified_paid" : "partially_paid";
  const now = new Date().toISOString();

  await supabase
    .from("payment_instalments")
    .update({
      finance_confirmed_amount: nextConfirmed,
      finance_confirmed_at: now,
      finance_confirmed_by: userId,
      finance_confirmation_reference: input.finance_confirmation_reference.trim(),
      status: nextStatus,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", instalmentId);

  const reconDate = input.reconciliation_date
    ? input.reconciliation_date.slice(0, 10)
    : now.slice(0, 10);

  await supabase
    .from("order_payment_schedules")
    .update({
      last_reconciliation_date: reconDate,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", String(row.schedule_id));

  await supabase.from("payment_events").insert({
    organization_id: orgId,
    instalment_id: instalmentId,
    order_id: String(row.order_id),
    event_type: "finance_confirmed_received",
    amount: roundCurrency(input.confirmed_amount),
    currency_code: String(row.currency_code || "USD"),
    reference_code: input.finance_confirmation_reference.trim(),
    note: input.note?.trim() || `Finance confirmed receipt (${nextStatus}).`,
    actor_user_id: userId,
  });

  await recomputeOrderPaymentSummary(orgId, String(row.order_id));

  const ledger = await listPaymentLedger(orgId, { orderId: String(row.order_id) });
  const updated = ledger.instalments.find((i) => i.id === instalmentId);
  if (!updated) throw new Error("Failed to reload confirmed instalment");
  return updated;
}

/**
 * STRICT FINANCE GATE: Logs immutable correction or dispute audit event.
 */
export async function correctPaymentInstalment(
  orgId: string,
  userId: string,
  callerRole: Role,
  callerPermissions: MemberPermissions | null | undefined,
  instalmentId: string,
  input: {
    event_type: "adjustment_correction" | "disputed" | "reconciliation_logged";
    new_expected_amount?: number;
    new_confirmed_amount?: number;
    new_status?: InstalmentStatus;
    reconciliation_date?: string | null;
    reference_code?: string | null;
    note: string;
  }
): Promise<PaymentInstalmentRecord> {
  if (!canConfirmPayments(callerRole, callerPermissions)) {
    throw new ForbiddenError(
      "Only Finance or an authorized Administrator can log payment adjustments or corrections."
    );
  }

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("payment_instalments")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", instalmentId)
    .single();

  if (error || !row) {
    throw new Error("Payment instalment not found.");
  }

  const now = new Date().toISOString();
  const nextExpected =
    input.new_expected_amount !== undefined
      ? roundCurrency(input.new_expected_amount)
      : Number(row.expected_amount);
  const nextConfirmed =
    input.new_confirmed_amount !== undefined
      ? roundCurrency(input.new_confirmed_amount)
      : row.finance_confirmed_amount !== null
        ? Number(row.finance_confirmed_amount)
        : null;

  const nextStatus =
    input.new_status ||
    (input.event_type === "disputed" ? "disputed" : (row.status as InstalmentStatus));

  await supabase
    .from("payment_instalments")
    .update({
      expected_amount: nextExpected,
      finance_confirmed_amount: nextConfirmed,
      status: nextStatus,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", instalmentId);

  if (input.reconciliation_date) {
    await supabase
      .from("order_payment_schedules")
      .update({
        last_reconciliation_date: input.reconciliation_date.slice(0, 10),
        updated_at: now,
      })
      .eq("organization_id", orgId)
      .eq("id", String(row.schedule_id));
  }

  await supabase.from("payment_events").insert({
    organization_id: orgId,
    instalment_id: instalmentId,
    order_id: String(row.order_id),
    event_type: input.event_type,
    amount: nextConfirmed ?? nextExpected,
    currency_code: String(row.currency_code || "USD"),
    reference_code: input.reference_code?.trim() || null,
    note: input.note.trim(),
    actor_user_id: userId,
  });

  await recomputeOrderPaymentSummary(orgId, String(row.order_id));

  const ledger = await listPaymentLedger(orgId, { orderId: String(row.order_id) });
  const updated = ledger.instalments.find((i) => i.id === instalmentId);
  if (!updated) throw new Error("Failed to reload corrected instalment");
  return updated;
}
