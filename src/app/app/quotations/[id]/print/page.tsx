import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getAuthContext } from "@/lib/auth/authorization";
import { getQuotationById } from "@/lib/services/quotations";
import {
  PrintLangMode,
  QuotationPrintView,
  SafePrintQuotationData,
} from "@/components/quotations/quotation-print-view";

export default async function QuotationPrintPage({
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
  const rawLang = sp.lang;
  const initialLang: PrintLangMode =
    rawLang === "ar" || rawLang === "en" || rawLang === "bilingual"
      ? rawLang
      : "bilingual";

  // Security gate: force employee projection so internal costs/margins NEVER enter printable output.
  let quotation;
  try {
    quotation = await getQuotationById(authContext.organization.id, id, {
      callerRole: "employee",
      callerPermissions: null,
    });
  } catch {
    notFound();
  }

  if (!["approved", "sent", "accepted"].includes(quotation.status) || !quotation.contactId) {
    return (
      <div className="mx-auto max-w-lg py-16 px-4 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900">
          Printable Customer Quotation Unavailable
        </h1>
        <p className="text-sm text-slate-600">
          {!quotation.contactId
            ? "Link a real buyer contact to this quotation before printing."
            : "This quotation must be approved before generating a customer-facing bilingual document."}
        </p>
        <Link
          href={`/app/quotations/${quotation.id}`}
          className="inline-flex rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Return to Quotation
        </Link>
      </div>
    );
  }

  const safeData: SafePrintQuotationData = {
    id: quotation.id,
    quoteNumber: quotation.quoteNumber,
    version: quotation.currentVersion,
    statusLabel: quotation.statusLabel,
    currencyCode: quotation.currencyCode,
    incoterm: quotation.incoterm,
    namedPlace: quotation.namedPlace,
    validityDate: quotation.validityDate,
    paymentTerms: quotation.paymentTerms,
    confirmedDispatchTiming: quotation.confirmedDispatchTiming,
    exclusions: quotation.exclusions,
    buyerName: quotation.contactName || quotation.dealName || "Valued Buyer",
    companyName: quotation.companyName,
    sellerHeader: quotation.sellerHeaderSnapshot,
    alternatives: quotation.alternatives.map((alt) => ({
      id: alt.id,
      label: alt.label,
      notes: alt.notes,
      lines: alt.lines.map((line) => ({
        id: line.id,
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
      charges: alt.charges.map((ch) => ({
        id: ch.id,
        label: ch.label,
        handlingStatus: ch.handlingStatus,
        amount: ch.amount,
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

  return <QuotationPrintView quotation={safeData} initialLang={initialLang} />;
}
