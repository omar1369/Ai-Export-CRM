import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getQuotationById } from "@/lib/services/quotations";
import {
  CustomerQuotationPdfPayload,
  generateQuotationPdfBuffer,
} from "@/lib/pdf/quotation-pdf";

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
    // Security gate: force employee role when building customer-facing PDFs
    // so internal unit costs and margins are stripped before PDF rendering.
    const quotation = await getQuotationById(authContext.organization.id, id, {
      callerRole: "employee",
      callerPermissions: null,
    });

    // Gate: Customer PDF requires an approved/sent/accepted quotation AND a real linked contact
    if (!["approved", "sent", "accepted"].includes(quotation.status)) {
      return NextResponse.json(
        {
          error:
            "Customer PDF is available only after this quotation is approved.",
        },
        { status: 422 }
      );
    }

    if (!quotation.contactId) {
      return NextResponse.json(
        {
          error:
            "Link a real buyer contact to this quotation before downloading the Customer PDF.",
        },
        { status: 422 }
      );
    }

    const payload: CustomerQuotationPdfPayload = {
      quoteNumber: quotation.quoteNumber,
      version: quotation.currentVersion,
      statusLabel: quotation.statusLabel,
      currencyCode: quotation.currencyCode,
      incoterm: quotation.incoterm,
      namedPlace: quotation.namedPlace,
      paymentTerms: quotation.paymentTerms,
      validityDate: quotation.validityDate,
      confirmedDispatchTiming: quotation.confirmedDispatchTiming,
      exclusions: quotation.exclusions,
      sellerHeader: quotation.sellerHeaderSnapshot,
      buyerName: quotation.contactName || quotation.dealName || "Valued Buyer",
      companyName: quotation.companyName,
      alternatives: quotation.alternatives.map((alt) => ({
        label: alt.label,
        notes: alt.notes,
        lines: alt.lines.map((line) => ({
          skuCode: line.skuCode,
          productName: line.productName,
          packagingFormat: line.packagingFormat,
          packSize: line.packSize,
          certifications: line.certifications,
          quantity: line.quantity,
          unit: line.unit,
          unitPrice: line.unitPrice,
          discountPct: line.discountPct,
          taxPct: line.taxPct,
          lineTotal: line.lineTotal,
        })),
        charges: alt.charges.map((c) => ({
          label: c.label,
          handlingStatus: c.handlingStatus,
          amount: c.amount,
        })),
        totals: {
          subtotalGross: alt.totals.subtotalGross,
          totalDiscounts: alt.totals.totalDiscounts,
          netMerchandiseTotal: alt.totals.netMerchandiseTotal,
          totalTaxes: alt.totals.totalTaxes,
          separateChargesTotal: alt.totals.separateChargesTotal,
          grandTotal: alt.totals.grandTotal,
          maxDiscountPct: alt.totals.maxDiscountPct,
          hasUnresolvedRequiredCharges: alt.totals.hasUnresolvedRequiredCharges,
          unresolvedRequiredChargesCount: alt.totals.unresolvedRequiredChargesCount,
        },
      })),
    };

    const pdfBuffer = generateQuotationPdfBuffer(payload);
    const safeFileName = `${quotation.quoteNumber.replace(/[^A-Za-z0-9._-]/g, "_")}_v${quotation.currentVersion}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate quotation PDF";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
