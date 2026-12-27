"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Globe } from "lucide-react";
import type { ProformaInvoicePayload } from "@/lib/pdf/proforma-pdf";

export type ProformaLangMode = "bilingual" | "en" | "ar";

function fmtMoney(currency: string, amount: number): string {
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ProformaPrintView({
  orderId,
  proforma,
  initialLang = "bilingual",
}: {
  orderId: string;
  proforma: ProformaInvoicePayload;
  initialLang?: ProformaLangMode;
}) {
  const [lang, setLang] = useState<ProformaLangMode>(initialLang);
  const showEn = lang === "en" || lang === "bilingual";
  const showAr = lang === "ar" || lang === "bilingual";
  const isArabicPrimary = lang === "ar";

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={`/app/orders/${orderId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Order
          </Link>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-1.5">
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

      <article
        dir={isArabicPrimary ? "rtl" : "ltr"}
        className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-6 print:shadow-none"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="space-y-1">
            <h1 className="text-xl font-extrabold text-slate-900">
              {proforma.sellerHeader.legalName}
            </h1>
            {proforma.sellerHeader.address && (
              <p className="text-xs text-slate-600">{proforma.sellerHeader.address}</p>
            )}
            {proforma.sellerHeader.taxId && (
              <p className="font-mono text-xs text-slate-500">
                {showEn ? "Tax / Reg ID:" : "الرقم الضريبي:"} {proforma.sellerHeader.taxId}
              </p>
            )}
          </div>

          <div className={isArabicPrimary ? "text-start" : "text-end"}>
            {showEn && (
              <p className="text-sm font-bold uppercase tracking-wider text-teal-800">
                Proforma Invoice
              </p>
            )}
            {showAr && (
              <p dir="rtl" className="text-base font-bold text-teal-800">
                فاتورة مبدئية (بروفورما)
              </p>
            )}
            <p className="mt-1 font-mono text-sm font-bold text-slate-900">
              {proforma.proformaNumber}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {showEn ? "Date:" : "التاريخ:"} {proforma.issueDate}
            </p>
          </div>
        </header>

        <section className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2 text-xs">
          <div className="space-y-1">
            <p className="font-semibold uppercase tracking-wide text-slate-500">
              {showEn && "Bill To"}
              {showEn && showAr && " / "}
              {showAr && <span dir="rtl">إلى</span>}
            </p>
            <p className="text-sm font-bold text-slate-900">
              {proforma.companyName || proforma.buyerName}
            </p>
            {proforma.companyName && <p className="text-slate-700">{proforma.buyerName}</p>}
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            <div>
              <dt className="text-slate-500">{showEn ? "Order Ref" : "مرجع الطلب"}</dt>
              <dd className="font-mono font-semibold text-slate-900">{proforma.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{showEn ? "Buyer PO" : "أمر الشراء"}</dt>
              <dd className="font-mono font-semibold text-slate-900">{proforma.customerPoRef || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">{showEn ? "Incoterm" : "شرط التسليم"}</dt>
              <dd className="font-semibold text-slate-900">
                {proforma.incoterm} {proforma.namedPlace || ""}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">{showEn ? "Currency" : "العملة"}</dt>
              <dd className="font-semibold text-slate-900">{proforma.currencyCode}</dd>
            </div>
          </dl>
        </section>

        <div className="mt-6 overflow-hidden rounded-lg border border-slate-300">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 bg-slate-900 text-white">
              <tr>
                <th className="px-3 py-2.5 text-start font-semibold">
                  {showEn && "Product"}
                  {showEn && showAr && " · "}
                  {showAr && <span dir="rtl">المنتج</span>}
                </th>
                <th className="px-3 py-2.5 text-end font-semibold">
                  {showEn && "Qty"}
                  {showEn && showAr && " · "}
                  {showAr && <span dir="rtl">الكمية</span>}
                </th>
                <th className="px-3 py-2.5 text-end font-semibold">
                  {showEn && "Unit Price"}
                  {showEn && showAr && " · "}
                  {showAr && <span dir="rtl">سعر الوحدة</span>}
                </th>
                <th className="px-3 py-2.5 text-end font-semibold">
                  {showEn && "Total"}
                  {showEn && showAr && " · "}
                  {showAr && <span dir="rtl">الإجمالي</span>}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {proforma.lines.map((line, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2.5">
                    <div dir="auto" className="font-semibold text-slate-900">
                      {line.productName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {[line.skuCode, line.packagingFormat, line.packSize].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-slate-800">
                    {line.orderedQty.toLocaleString("en-US")} {line.unit}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-slate-800">
                    {fmtMoney(proforma.currencyCode, line.unitPrice)}
                  </td>
                  <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-slate-900">
                    {fmtMoney(proforma.currencyCode, line.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900 bg-slate-50 text-sm font-bold text-slate-900">
                <td colSpan={3} className="px-3 py-3 text-end">
                  {showEn && "Total Proforma Amount"}
                  {showEn && showAr && " / "}
                  {showAr && <span dir="rtl">إجمالي الفاتورة المبدئية</span>}
                </td>
                <td className="px-3 py-3 text-end tabular-nums">
                  {fmtMoney(proforma.currencyCode, proforma.totalAmount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {proforma.paymentSchedule.length > 0 && (
          <section className="mt-5 rounded-lg border border-slate-200 p-4 text-xs">
            <h2 className="mb-2 font-bold text-slate-900">
              {showEn && "Payment Schedule"}
              {showEn && showAr && " / "}
              {showAr && <span dir="rtl">جدول الدفعات</span>}
            </h2>
            <ul className="divide-y divide-slate-100">
              {proforma.paymentSchedule.map((p, idx) => (
                <li key={idx} className="flex items-center justify-between py-1.5">
                  <div>
                    <span className="font-semibold text-slate-900">{p.label}</span>{" "}
                    <span className="text-slate-500">({p.triggerLabel})</span>
                    {p.dueDate && (
                      <span className="ms-2 text-[11px] text-slate-500 tabular-nums">
                        Due: {p.dueDate}
                      </span>
                    )}
                  </div>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {fmtMoney(proforma.currencyCode, p.expectedAmount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-6 space-y-3 border-t border-slate-200 pt-4 text-xs text-slate-600">
          {proforma.paymentTerms && (
            <p dir="auto">
              <strong className="text-slate-900">
                {showEn ? "Payment Terms:" : "شروط الدفع:"}
              </strong>{" "}
              {proforma.paymentTerms}
            </p>
          )}
          {proforma.sellerHeader.bankDetails && (
            <p dir="auto" className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
              <strong className="font-sans text-slate-900">
                {showEn ? "Approved Remittance Bank Details:" : "بيانات التحويل البنكي:"}
              </strong>{" "}
              {proforma.sellerHeader.bankDetails}
            </p>
          )}
          <p className="pt-2 text-center text-[10px] text-slate-400">
            Preliminary invoice for payment &amp; import permit arrangements · Generated by Dex AI
          </p>
        </footer>
      </article>
    </div>
  );
}
