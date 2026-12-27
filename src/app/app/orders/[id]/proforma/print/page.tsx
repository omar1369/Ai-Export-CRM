import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getOrderById } from "@/lib/services/orders";
import { getOrganizationSettings } from "@/lib/services/settings";
import { listPaymentLedger } from "@/lib/services/payments";
import type { ProformaInvoicePayload } from "@/lib/pdf/proforma-pdf";
import {
  ProformaLangMode,
  ProformaPrintView,
} from "@/components/orders/proforma-print-view";

export default async function OrderProformaPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { id } = await params;
  const sp = await searchParams;
  const initialLang: ProformaLangMode =
    sp.lang === "ar" || sp.lang === "en" || sp.lang === "bilingual"
      ? sp.lang
      : "bilingual";

  const orgId = authContext.organization.id;
  let order;
  try {
    order = await getOrderById(orgId, id, {
      callerRole: "employee",
      callerPermissions: null,
    });
  } catch {
    notFound();
  }

  const [orgSettings, ledger] = await Promise.all([
    getOrganizationSettings(orgId).catch(() => null),
    listPaymentLedger(orgId, { orderId: id }).catch(() => ({
      currencySummaries: [],
      instalments: [],
    })),
  ]);

  const proformaNumber = order.orderNumber.startsWith("ORD-")
    ? order.orderNumber.replace(/^ORD-/, "PI-")
    : `PI-${order.orderNumber}`;

  const proforma: ProformaInvoicePayload = {
    proformaNumber,
    orderNumber: order.orderNumber,
    customerPoRef: order.customerPoRef,
    issueDate: new Date().toISOString().slice(0, 10),
    currencyCode: order.currencyCode,
    incoterm: order.incoterm,
    namedPlace: order.namedPlace,
    paymentTerms: order.paymentTerms,
    confirmedProductionDate: order.confirmedProductionDate,
    confirmedDispatchDate: order.confirmedDispatchDate,
    buyerName: order.contactName || order.dealName || "Valued Buyer",
    companyName: order.companyName,
    sellerHeader: {
      legalName:
        orgSettings?.sellerLegalName || orgSettings?.name || authContext.organization.name,
      taxId: orgSettings?.sellerTaxId ?? null,
      address: orgSettings?.sellerAddress ?? null,
      bankDetails: orgSettings?.sellerBankDetails ?? null,
    },
    lines: order.lines.map((line) => ({
      skuCode: line.skuCode,
      productName: line.productName,
      packagingFormat: line.packagingFormat,
      packSize: line.packSize,
      orderedQty: line.orderedQty,
      unit: line.unit,
      unitPrice: line.unitPrice,
      discountPct: line.discountPct,
      taxPct: line.taxPct,
      lineTotal: line.lineTotal,
    })),
    totalAmount: order.totalAmount,
    paymentSchedule: ledger.instalments
      .filter((i) => i.status !== "cancelled")
      .map((i) => ({
        label: i.instalmentLabel,
        triggerLabel: i.triggerLabel,
        dueDate: i.dueDate,
        expectedAmount: i.expectedAmount,
      })),
  };

  return <ProformaPrintView orderId={order.id} proforma={proforma} initialLang={initialLang} />;
}
