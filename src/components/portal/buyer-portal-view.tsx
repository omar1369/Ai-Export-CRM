import {
  FileDown,
  Layers,
  PackageCheck,
  Ship,
  ExternalLink,
  CheckCircle2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { BuyerPortalPublicPayload } from "@/lib/services/portal";

interface BuyerPortalViewProps {
  token: string;
  portal: BuyerPortalPublicPayload;
}

export function BuyerPortalView({ token, portal }: BuyerPortalViewProps) {
  return (
    <div className="min-h-screen bg-[#F5F3ED] text-[#172B3D]">
      {/* Seller Top Header */}
      <header className="border-b border-[#E1E5E7] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142A43] text-white">
              <ShieldCheck className="h-5 w-5 text-[#168C85]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#142A43]">
                {portal.sellerName}
              </h1>
              {portal.sellerAddress && (
                <p className="text-xs text-[#667684]">{portal.sellerAddress}</p>
              )}
            </div>
          </div>

          <div className="text-xs text-[#667684] sm:text-right">
            <div className="font-semibold text-[#142A43]">
              {portal.portalLabel}
            </div>
            <div>Link expires: {portal.expiresAt.slice(0, 10)}</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {/* Deal Banner */}
        <section className="rounded-2xl border border-[#E1E5E7] bg-white p-6 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#168C85]">
            Shared Export Transaction Portal
          </div>
          <h2 className="mt-1 text-2xl font-bold text-[#142A43]">
            {portal.dealName}
          </h2>
          {portal.buyerCompanyName && (
            <p className="mt-1 text-sm text-[#526270]">
              Prepared for: <strong>{portal.buyerCompanyName}</strong>
            </p>
          )}
        </section>

        {/* 1. Approved / Sent Commercial Quotations */}
        {portal.quotations.length > 0 && (
          <section className="rounded-2xl border border-[#E1E5E7] bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-[#142A43]">
              Approved Quotations
            </h3>
            <div className="space-y-3">
              {portal.quotations.map((q) => (
                <div
                  key={q.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#E1E5E7] bg-[#F7F8F6] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#142A43]">
                        {q.quoteNumber} (v{q.version})
                      </span>
                      <span className="rounded-full bg-[#25846B]/10 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#25846B]">
                        {q.statusLabel}
                      </span>
                    </div>
                    <div className="text-[#526270]">
                      {q.currencyCode} · {q.incoterm}
                      {q.namedPlace ? ` (${q.namedPlace})` : ""}
                      {q.validityDate ? ` • Valid until ${q.validityDate}` : ""}
                    </div>
                    {q.alternatives.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1 tabular-nums">
                        {q.alternatives.map((alt) => (
                          <span
                            key={alt.id}
                            className="rounded border border-[#E1E5E7] bg-white px-2 py-0.5 text-[11px] font-medium"
                          >
                            {alt.label}: {q.currencyCode}{" "}
                            {alt.grandTotal.toLocaleString()}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <a
                    href={`/api/portal/${encodeURIComponent(token)}/quotation-pdf?quotationId=${encodeURIComponent(q.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#168C85] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F716C]"
                  >
                    <FileDown className="h-4 w-4" />
                    Download PDF
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 2. Packaging Artwork Proofs */}
        {portal.artworks.length > 0 && (
          <section className="rounded-2xl border border-[#E1E5E7] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#168C85]" />
              <h3 className="text-base font-bold text-[#142A43]">
                Packaging Artwork Proofs
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {portal.artworks.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E1E5E7] p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-[#142A43]">
                      {a.productName} (v{a.currentVersion})
                    </div>
                    <div className="text-[#526270]">
                      {a.packagingFormat || "Print proof"} ·{" "}
                      <span className="capitalize">
                        {a.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    {(a.confirmedProductionDate || a.confirmedDispatchDate) && (
                      <div className="text-[11px] text-[#667684] tabular-nums">
                        {a.confirmedProductionDate
                          ? `Prod: ${a.confirmedProductionDate}`
                          : ""}{" "}
                        {a.confirmedDispatchDate
                          ? `• Dispatch: ${a.confirmedDispatchDate}`
                          : ""}
                      </div>
                    )}
                  </div>
                  <a
                    href={`/api/portal/${encodeURIComponent(token)}/artwork-preview?artworkId=${encodeURIComponent(a.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E1E5E7] bg-white px-3 py-1.5 font-medium text-[#142A43] hover:border-[#168C85]"
                  >
                    Preview
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Sample Dispatches */}
        {portal.samples.length > 0 && (
          <section className="rounded-2xl border border-[#E1E5E7] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#168C85]" />
              <h3 className="text-base font-bold text-[#142A43]">
                Sample Shipments
              </h3>
            </div>
            <div className="space-y-2.5">
              {portal.samples.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1E5E7] p-3.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#142A43]">
                      {s.referenceCode}
                    </span>
                    <span className="ms-2 rounded bg-[#ECEFEF] px-2 py-0.5 capitalize">
                      {s.statusLabel}
                    </span>
                    {s.trackingNumber && (
                      <span className="ms-2 text-[#526270]">
                        {s.courierProvider.toUpperCase()}: {s.trackingNumber}
                      </span>
                    )}
                  </div>
                  {s.trackingUrl && (
                    <a
                      href={s.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#168C85] hover:underline"
                    >
                      Track Courier
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. Export Shipment Milestones */}
        {portal.shipments.length > 0 && (
          <section className="rounded-2xl border border-[#E1E5E7] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Ship className="h-4 w-4 text-[#168C85]" />
              <h3 className="text-base font-bold text-[#142A43]">
                Shipment Progress &amp; Milestones
              </h3>
            </div>
            <div className="space-y-4">
              {portal.shipments.map((sh) => (
                <div
                  key={sh.id}
                  className="rounded-xl border border-[#E1E5E7] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#142A43]">
                        {sh.shipmentNumber}
                      </span>
                      {sh.orderNumber && (
                        <span className="ms-2 text-[#667684]">
                          Order {sh.orderNumber}
                        </span>
                      )}
                      {(sh.originPort || sh.destinationPort) && (
                        <span className="ms-2 text-[#526270]">
                          • {sh.originPort || "Origin"} →{" "}
                          {sh.destinationPort || "Destination"}
                        </span>
                      )}
                    </div>
                    <span className="rounded-full bg-[#168C85]/10 px-2.5 py-0.5 font-semibold capitalize text-[#168C85]">
                      {sh.shipmentStatusLabel}
                    </span>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {sh.milestones.map((m, idx) => (
                      <div
                        key={`${sh.id}-${idx}`}
                        className="rounded-lg border border-[#E1E5E7] bg-[#F7F8F6] p-2.5 text-[11px]"
                      >
                        <div className="flex items-center gap-1 font-semibold text-[#142A43]">
                          {m.status === "completed" ? (
                            <CheckCircle2 className="h-3 w-3 text-[#25846B]" />
                          ) : (
                            <Clock className="h-3 w-3 text-[#667684]" />
                          )}
                          <span className="truncate">{m.label}</span>
                        </div>
                        <div className="mt-1 tabular-nums text-[#526270]">
                          Plan: {m.originalPlannedDate || "—"}
                        </div>
                        <div className="tabular-nums text-[#142A43]">
                          Est/Act: {m.actualDate || m.latestEstimatedDate || "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
