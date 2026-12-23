"use client";

import { useState } from "react";
import { ShieldCheck, Plus, Copy, Check, Trash2, ExternalLink } from "lucide-react";
import { BuyerPortalLinkRecord } from "@/lib/services/portal";

interface DealPortalPanelProps {
  dealId: string;
  initialLinks: BuyerPortalLinkRecord[];
  canManage: boolean;
}

export function DealPortalPanel({
  dealId,
  initialLinks,
  canManage,
}: DealPortalPanelProps) {
  const [links, setLinks] = useState<BuyerPortalLinkRecord[]>(initialLinks);
  const [label, setLabel] = useState("Buyer Transaction Portal");
  const [expiresDays, setExpiresDays] = useState("14");
  const [shareQuotations, setShareQuotations] = useState(true);
  const [shareArtworks, setShareArtworks] = useState(true);
  const [shareSamples, setShareSamples] = useState(true);
  const [shareShipments, setShareShipments] = useState(true);
  const [creating, setCreating] = useState(false);
  const [freshPortalUrl, setFreshPortalUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateLink(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setFreshPortalUrl(null);
    try {
      const res = await fetch(`/api/deals/${dealId}/portal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          expires_in_days: Number(expiresDays) || 14,
          share_quotations: shareQuotations,
          share_artworks: shareArtworks,
          share_samples: shareSamples,
          share_shipments: shareShipments,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to generate buyer portal link");
        return;
      }
      setLinks((prev) => [json.data.link, ...prev]);
      setFreshPortalUrl(json.data.portalUrl);
    } catch {
      setError("Network error generating portal link");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(linkId: string) {
    const res = await fetch(
      `/api/deals/${dealId}/portal?linkId=${encodeURIComponent(linkId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setLinks((prev) =>
        prev.map((l) =>
          l.id === linkId
            ? { ...l, isActive: false, revokedAt: new Date().toISOString() }
            : l
        )
      );
    }
  }

  async function handleCopyUrl() {
    if (!freshPortalUrl) return;
    await navigator.clipboard.writeText(freshPortalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Buyer-Facing Portal Links
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Generate tokenized buyer links exposing ONLY approved quotation PDFs, customer-review/approved packaging proofs, sample tracking, and shipment milestones (zero internal costs, notes, or margins).
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}

      {freshPortalUrl && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-2">
          <div className="font-semibold text-emerald-950">
            Private buyer link created (copy it now — we only show it once for security):
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 truncate rounded border border-emerald-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900">
              {freshPortalUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy Link"}
            </button>
            <a
              href={freshPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-medium text-emerald-900"
            >
              Open
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {canManage && (
        <form
          onSubmit={handleGenerateLink}
          className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700">Portal Label</label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">
                Expires in Days (1–90)
              </label>
              <input
                type="number"
                min="1"
                max="90"
                value={expiresDays}
                onChange={(e) => setExpiresDays(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={shareQuotations}
                onChange={(e) => setShareQuotations(e.target.checked)}
              />
              <span>Approved Quotes</span>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={shareArtworks}
                onChange={(e) => setShareArtworks(e.target.checked)}
              />
              <span>Packaging Artworks</span>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={shareSamples}
                onChange={(e) => setShareSamples(e.target.checked)}
              />
              <span>Sample Tracking</span>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={shareShipments}
                onChange={(e) => setShareShipments(e.target.checked)}
              />
              <span>Shipment Milestones</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {creating ? "Generating..." : "Create Shareable Portal Link"}
          </button>
        </form>
      )}

      {/* Existing Links */}
      {links.length === 0 ? (
        <p className="text-xs text-slate-500">No buyer portal links created yet.</p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {links.map((l) => (
            <div
              key={l.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900">
                  {l.label}{" "}
                  <span
                    className={`ms-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      l.isActive
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {l.isActive ? "Active" : "Revoked"}
                  </span>
                </div>
                <div className="text-slate-500 tabular-nums">
                  Expires: {l.expiresAt.slice(0, 10)}
                  {l.lastAccessedAt
                    ? ` • Last viewed: ${l.lastAccessedAt.slice(0, 10)}`
                    : " • Not viewed yet"}
                </div>
              </div>

              {l.isActive && canManage && (
                <button
                  type="button"
                  onClick={() => handleRevoke(l.id)}
                  className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
