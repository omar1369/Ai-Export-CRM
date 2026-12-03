import { z } from "zod";

export const INSTALMENT_TRIGGER_TYPES = [
  "order_confirmation",
  "before_production",
  "before_dispatch",
  "against_bl",
  "delivery",
  "custom_date",
] as const;

export type InstalmentTriggerType = (typeof INSTALMENT_TRIGGER_TYPES)[number];

export const INSTALMENT_TRIGGER_LABELS: Record<InstalmentTriggerType, string> = {
  order_confirmation: "At Order Confirmation",
  before_production: "Before Production",
  before_dispatch: "Before Dispatch",
  against_bl: "Against B/L / Air Waybill Copy",
  delivery: "Upon Delivery",
  custom_date: "Scheduled Date",
};

export const INSTALMENT_STATUSES = [
  "scheduled",
  "customer_reported",
  "partially_paid",
  "verified_paid",
  "disputed",
  "cancelled",
] as const;

export type InstalmentStatus = (typeof INSTALMENT_STATUSES)[number];

export const INSTALMENT_STATUS_LABELS: Record<InstalmentStatus, string> = {
  scheduled: "Scheduled / Unpaid",
  customer_reported: "Customer Reported Sent",
  partially_paid: "Partially Confirmed",
  verified_paid: "Finance Confirmed Received",
  disputed: "Disputed / Hold",
  cancelled: "Cancelled",
};

export const PAYMENT_EVENT_TYPES = [
  "created",
  "customer_reported_sent",
  "finance_confirmed_received",
  "adjustment_correction",
  "disputed",
  "reconciliation_logged",
] as const;

export type PaymentEventType = (typeof PAYMENT_EVENT_TYPES)[number];

export const CreateScheduleInstalmentInputSchema = z.object({
  instalment_label: z.string().trim().min(1, "Label is required").max(150),
  trigger_type: z.enum(INSTALMENT_TRIGGER_TYPES).default("custom_date"),
  due_date: z.string().nullable().optional(),
  expected_amount: z.coerce.number().positive("Amount must be > 0"),
});

export const CreatePaymentScheduleSchema = z.object({
  order_id: z.string().uuid("Valid order_id is required"),
  last_reconciliation_date: z.string().nullable().optional(),
  reconciliation_notes: z.string().trim().max(500).nullable().optional(),
  instalments: z
    .array(CreateScheduleInstalmentInputSchema)
    .min(1, "At least 1 payment instalment is required"),
});

export const ReportCustomerPaymentSchema = z.object({
  reported_amount: z.coerce.number().positive("Reported amount must be > 0"),
  customer_reference: z.string().trim().max(150).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export const FinanceConfirmPaymentSchema = z.object({
  confirmed_amount: z.coerce.number().positive("Confirmed amount must be > 0"),
  finance_confirmation_reference: z.string().trim().min(1, "Bank / remittance reference is required").max(150),
  reconciliation_date: z.string().nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
});

export const CorrectPaymentInstalmentSchema = z.object({
  event_type: z.enum(["adjustment_correction", "disputed", "reconciliation_logged"]),
  new_expected_amount: z.coerce.number().positive().optional(),
  new_confirmed_amount: z.coerce.number().nonnegative().optional(),
  new_status: z.enum(INSTALMENT_STATUSES).optional(),
  reconciliation_date: z.string().nullable().optional(),
  reference_code: z.string().trim().max(150).nullable().optional(),
  note: z.string().trim().min(3, "Correction explanation is required").max(1000),
});
