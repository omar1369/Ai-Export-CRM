"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Globe } from "lucide-react";
import type { AlternativeTotalsSummary } from "@/lib/pricing/quotation-math";

export type PrintLangMode = "bilingual" | "en" | "ar";

export interface SafePrintQuotationData {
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
  exclusions: string | null;
  buyerName: string;
  companyName: string | null;
  sellerHeader: {
    legalName: string;
    taxId?: string | null;
    address?: string | null;
    bankDetails?: string | null;
  };
  alternatives: Array<{
    id: string;
    label: string;
    notes: string | null;
    lines: Array<{
      id: string;
      skuCode: string | null;
      productName: string;
      packagingFormat: string | null;
      packSize: string | null;
      certifications: string | null;
      quantity: number;
      unit: string;
      unitPrice: number;
      discountPct: number;
      taxPct: number;
      lineTotal: number;
    }>;
    charges: Array<{
      id: string;
      label: string;
      handlingStatus: string;
      amount: number;
    }>;
    totals: Omit<AlternativeTotalsSummary, "internalMargin">;
  }>;
}

function fmtMoney(currency: string, amount: number): string {
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function QuotationPrintView({
  quotation,
  initialLang = "bilingual",
}: {
  quotation: SafePrintQuotationData;
  initialLang?: PrintLangMode;
}) {
  const [lang, setLang] = useState<PrintLangMode>(initialLang);
  const showEn = lang === "en" || lang === "bilingual";
  const showAr = lang === "ar" || lang === "bilingual";
  const isArabicPrimary = lang === "ar";

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      {/* Screen-only toolbar */}
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={`/app/quotations/${quotation.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Quotation
          </Link>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Globe className="h-3.5 w-3.5 text-teal-700" />
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-200">
              {(["bilingual", "en", "ar"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLang(mode)}
                  className={`px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    lang === mode
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {mode === "bilingual" ? "EN / عربي" : mode === "en" ? "English" : "العربية"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Printer className="h-3.5 w-3.5" />
          Print / Save as PDF
        </button>
      </div>

      {/* Printable A4 Sheet */}
      <article
        dir={isArabicPrimary ? "rtl" : "ltr"}
        className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-6 print:shadow-none"
      >
        {/* Seller Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
              {quotation.sellerHeader.legalName}
            </h1>
            {quotation.sellerHeader.address && (
              <p className="text-xs text-slate-600">{quotation.sellerHeader.address}</p>
            )}
            {quotation.sellerHeader.taxId && (
              <p className="text-xs text-slate-500 font-mono">
                {showEn ? "Tax / Reg ID:" : "الرقم الضريبي:"} {quotation.sellerHeader.taxId}
              </p>
            )}
          </div>

          <div className={isArabicPrimary ? "text-start" : "text-end"}>
            {showEn && (
              <p className="text-sm font-bold uppercase tracking-wider text-teal-800">
                Commercial Quotation
              </p>
            )}
            {showAr && (
              <p dir="rtl" className="text-base font-bold text-teal-800">
                عرض سعر تجاري
              </p>
            )}
            <p className="mt-1 font-mono text-sm font-bold text-slate-900">
              {quotation.quoteNumber} · v{quotation.version}
            </p>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">
              {quotation.statusLabel}
            </p>
          </div>
        </header>

        {/* Buyer & Trade Terms Summary */}
        <section className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
          <div className="space-y-1 text-xs">
            <p className="font-semibold uppercase tracking-wide text-slate-500">
              {showEn && "Prepared For"}
              {showEn && showAr && " / "}
              {showAr && <span dir="rtl">مُقدم إلى</span>}
            </p>
            <p className="text-sm font-bold text-slate-900">
              {quotation.companyName || quotation.buyerName}
            </p>
            {quotation.companyName && (
              <p className="text-slate-700">{quotation.buyerName}</p>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <div>
              <dt className="text-slate-500">
                {showEn && "Incoterm"}
                {showEn && showAr && " / "}
                {showAr && <span dir="rtl">شرط التسليم</span>}
              </dt>
              <dd className="font-semibold text-slate-900">
                {quotation.incoterm} {quotation.namedPlace || ""}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">
                {showEn && "Currency"}
                {showEn && showAr && " / "}
                {showAr && <span dir="rtl">العملة</span>}
              </dt>
              <dd className="font-semibold text-slate-900">{quotation.currencyCode}</dd>
            </div>
            <div>
              <dt className="text-slate-500">
                {showEn && "Valid Until"}
                {showEn && showAr && " / "}
                {showAr && <span dir="rtl">صالح حتى</span>}
              </dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {quotation.validityDate || "—"}
              </dd>
            </div>
            {quotation.confirmedDispatchTiming && (
              <div>
                <dt className="text-slate-500">
                  {showEn && "Dispatch"}
                  {showEn && showAr && " / "}
                  {showAr && <span dir="rtl">الشحن</span>}
                </dt>
                <dd className="font-semibold text-slate-900">
                  {quotation.confirmedDispatchTiming}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {quotation.paymentTerms && (
          <div className="mt-3 rounded-lg border border-slate-200 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-700">
              {showEn && "Payment Terms"}
              {showEn && showAr && " / "}
              {showAr && <span dir="rtl">شروط الدفع</span>}:
            </span>{" "}
            <span className="text-slate-800">{quotation.paymentTerms}</span>
          </div>
        )}

        {/* Offer Alternatives */}
        <div className="mt-6 space-y-6">
          {quotation.alternatives.map((alt) => (
            <section
              key={alt.id}
              className="overflow-hidden rounded-lg border border-slate-300"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-2.5 text-white">
                <h2 className="text-sm font-bold">{alt.label}</h2>
                <span className="text-xs font-mono font-semibold text-teal-200 tabular-nums">
                  {fmtMoney(quotation.currencyCode, alt.totals.grandTotal)}
                </span>
              </div>

              {alt.notes && (
                <p
                  dir="auto"
                  className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-700"
                >
                  {alt.notes}
                </p>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-slate-200 bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-start font-semibold">
                        {showEn && "Product / Spec"}
                        {showEn && showAr && " · "}
                        {showAr && <span dir="rtl">المنتج والمواصفات</span>}
                      </th>
                      <th className="px-3 py-2 text-end font-semibold">
                        {showEn && "Qty"}
                        {showEn && showAr && " · "}
                        {showAr && <span dir="rtl">الكمية</span>}
                      </th>
                      <th className="px-3 py-2 text-end font-semibold">
                        {showEn && "Unit Price"}
                        {showEn && showAr && " · "}
                        {showAr && <span dir="rtl">سعر الوحدة</span>}
                      </th>
                      <th className="px-3 py-2 text-end font-semibold">
                        {showEn && "Disc %"}
                        {showEn && showAr && " · "}
                        {showAr && <span dir="rtl">الخصم</span>}
                      </th>
                      <th className="px-3 py-2 text-end font-semibold">
                        {showEn && "Total"}
                        {showEn && showAr && " · "}
                        {showAr && <span dir="rtl">الإجمالي</span>}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {alt.lines.map((line) => (
                      <tr key={line.id}>
                        <td className="px-3 py-2.5">
                          <div dir="auto" className="font-semibold text-slate-900">
                            {line.productName}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {[line.skuCode, line.packagingFormat, line.packSize, line.certifications]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums text-slate-800">
                          {line.quantity.toLocaleString("en-US")} {line.unit}
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums text-slate-800">
                          {fmtMoney(quotation.currencyCode, line.unitPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums text-slate-600">
                          {line.discountPct}%
                        </td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-slate-900">
                          {fmtMoney(quotation.currencyCode, line.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {alt.charges.length > 0 && (
                <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-2.5">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {showEn && "Trade & Logistics Charges"}
                    {showEn && showAr && " / "}
                    {showAr && <span dir="rtl">رسوم الشحن واللوجستيات</span>}
                  </p>
                  <ul className="space-y-1 text-xs">
                    {alt.charges.map((ch) => (
                      <li key={ch.id} className="flex items-center justify-between">
                        <span dir="auto" className="text-slate-700">
                          {ch.label}
                        </span>
                        <span className="font-medium tabular-nums text-slate-800">
                          {ch.handlingStatus === "separate"
                            ? fmtMoney(quotation.currencyCode, ch.amount)
                            : ch.handlingStatus.replace(/_/g, " ").toUpperCase()}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-slate-300 bg-white px-4 py-3">
                <dl className="ms-auto max-w-xs space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <dt>
                      {showEn && "Merchandise Subtotal"}
                      {showEn && showAr && " / "}
                      {showAr && <span dir="rtl">مجموع البضائع</span>}
                    </dt>
                    <dd className="tabular-nums">
                      {fmtMoney(quotation.currencyCode, alt.totals.netMerchandiseTotal)}
                    </dd>
                  </div>
                  {alt.totals.separateChargesTotal > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <dt>
                        {showEn && "Separate Freight / Charges"}
                        {showEn && showAr && " / "}
                        {showAr && <span dir="rtl">الشحن والرسوم المنفصلة</span>}
                      </dt>
                      <dd className="tabular-nums">
                        {fmtMoney(quotation.currencyCode, alt.totals.separateChargesTotal)}
                      </dd>
                    </div>
                  )}
                  {alt.totals.totalTaxes > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <dt>
                        {showEn && "Taxes"}
                        {showEn && showAr && " / "}
                        {showAr && <span dir="rtl">الضرائب</span>}
                      </dt>
                      <dd className="tabular-nums">
                        {fmtMoney(quotation.currencyCode, alt.totals.totalTaxes)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                    <dt>
                      {showEn && "Total Offer"}
                      {showEn && showAr && " / "}
                      {showAr && <span dir="rtl">الإجمالي</span>}
                    </dt>
                    <dd className="tabular-nums">
                      {fmtMoney(quotation.currencyCode, alt.totals.grandTotal)}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          ))}
        </div>

        {/* Footer Notes & Remittance */}
        <footer className="mt-6 space-y-3 border-t border-slate-200 pt-4 text-xs text-slate-600">
          {quotation.exclusions && (
            <p dir="auto">
              <strong className="text-slate-800">
                {showEn && "Exclusions & Notes"}
                {showEn && showAr && " / "}
                {showAr && <span dir="rtl">الاستثناءات والملاحظات</span>}:
              </strong>{" "}
              {quotation.exclusions}
            </p>
          )}
          {quotation.sellerHeader.bankDetails && (
            <p dir="auto" className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
              <strong className="font-sans text-slate-900">
                {showEn && "Approved Remittance Bank Details"}
                {showEn && showAr && " / "}
                {showAr && <span dir="rtl">بيانات التحويل البنكي</span>}:
              </strong>{" "}
              {quotation.sellerHeader.bankDetails}
            </p>
          )}
          <p className="pt-2 text-center text-[10px] text-slate-400">
            Generated by Dex AI · Subject to final confirmation by {quotation.sellerHeader.legalName}
          </p>
        </footer>
      </article>
    </div>
  );
}
