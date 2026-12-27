import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getOrderById } from "@/lib/services/orders";
import { getOrganizationSettings } from "@/lib/services/settings";
import { listPaymentLedger } from "@/lib/services/payments";
import {
  generateProformaInvoicePdfBuffer,
  ProformaInvoicePayload,
} from "@/lib/pdf/proforma-pdf";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const orgId = authContext.organization.id;

    // Security gate: force employee role so internal unit costs NEVER leak into buyer Proforma PDF.
    const [order, orgSettings, ledger] = await Promise.all([
      getOrderById(orgId, id, {
        callerRole: "employee",
        callerPermissions: null,
      }),
      getOrganizationSettings(orgId).catch(() => null),
      listPaymentLedger(orgId, { orderId: id }).catch(() => ({
        currencySummaries: [],
        instalments: [],
      })),
    ]);

    const proformaNumber = order.orderNumber.startsWith("ORD-")
      ? order.orderNumber.replace(/^ORD-/, "PI-")
      : `PI-${order.orderNumber}`;

    const payload: ProformaInvoicePayload = {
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
        legalName: orgSettings?.sellerLegalName || orgSettings?.name || authContext.organization.name,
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

    const pdfBuffer = generateProformaInvoicePdfBuffer(payload);
    const safeName = `${proformaNumber.replace(/[^A-Za-z0-9._-]/g, "_")}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate proforma invoice PDF";
    const status = message.toLowerCase().includes("not found") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
