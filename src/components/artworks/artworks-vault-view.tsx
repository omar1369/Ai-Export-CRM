"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FileImage,
  Plus,
  Search,
  Lock,
  Upload,
  ExternalLink,
  Calendar,
  History,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  Role,
  MemberPermissions,
  canApproveQuotations,
} from "@/lib/auth/permissions";
import { ArtworkRecord } from "@/lib/services/artworks";
import { DealItem } from "@/lib/services/deals";
import {
  ARTWORK_STATUSES,
  ARTWORK_STATUS_LABELS,
  ArtworkStatus,
} from "@/lib/validation/artworks";

interface ArtworksVaultViewProps {
  initialArtworks: ArtworkRecord[];
  deals: DealItem[];
  currentUserRole: Role;
  currentUserPermissions: MemberPermissions;
}

const STATUS_STYLES: Record<ArtworkStatus, string> = {
  preparing: "bg-slate-100 text-slate-700 border-slate-200",
  internal_review: "bg-amber-50 text-amber-800 border-amber-200",
  customer_review: "bg-sky-50 text-sky-800 border-sky-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  changes_requested: "bg-rose-50 text-rose-800 border-rose-200",
};

export function ArtworksVaultView({
  initialArtworks,
  deals,
  currentUserRole,
  currentUserPermissions,
}: ArtworksVaultViewProps) {
  const canApprove = canApproveQuotations(currentUserRole, currentUserPermissions);

  const [artworks, setArtworks] = useState<ArtworkRecord[]>(initialArtworks);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // New Artwork Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [dealId, setDealId] = useState(deals[0]?.id || "");
  const [skuCode, setSkuCode] = useState("");
  const [productName, setProductName] = useState("");
  const [packagingFormat, setPackagingFormat] = useState("");
  const [prodDate, setProdDate] = useState("");
  const [dispatchDate, setDispatchDate] = useState("");
  const [changeNotes, setChangeNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  // Replacement Upload Modal
  const [replacingArtwork, setReplacingArtwork] = useState<ArtworkRecord | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [replacementNotes, setReplacementNotes] = useState("");
  const [replacing, setReplacing] = useState(false);

  const filteredArtworks = artworks.filter((a) => {
    const matchesStatus = statusFilter === "all" || a.status === statusFilter;
    const term = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      a.productName.toLowerCase().includes(term) ||
      (a.skuCode || "").toLowerCase().includes(term) ||
      (a.dealName || "").toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  async function handleCreateArtwork(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setBanner({ type: "error", text: "Select a PDF, PNG, JPEG, or WebP artwork file." });
      return;
    }
    setCreating(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (dealId) formData.append("deal_id", dealId);
      if (skuCode) formData.append("sku_code", skuCode);
      formData.append("product_name", productName);
      if (packagingFormat) formData.append("packaging_format", packagingFormat);
      if (prodDate) formData.append("confirmed_production_date", prodDate);
      if (dispatchDate) formData.append("confirmed_dispatch_date", dispatchDate);
      if (changeNotes) formData.append("change_notes", changeNotes);

      const res = await fetch("/api/artworks", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to upload artwork" });
        return;
      }

      setArtworks((prev) => [json.data.artwork, ...prev]);
      setShowCreateModal(false);
      setProductName("");
      setSkuCode("");
      setPackagingFormat("");
      setProdDate("");
      setDispatchDate("");
      setChangeNotes("");
      setSelectedFile(null);
      setBanner({
        type: "success",
        text: `Uploaded ${json.data.artwork.productName} (v1).`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error uploading artwork" });
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(artworkId: string, nextStatus: ArtworkStatus) {
    setBanner(null);
    try {
      const res = await fetch(`/api/artworks/${artworkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Status update blocked" });
        return;
      }
      setArtworks((prev) =>
        prev.map((a) => (a.id === artworkId ? json.data.artwork : a))
      );
      setBanner({
        type: "success",
        text: `Updated status to ${json.data.artwork.statusLabel}.`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error updating artwork status" });
    }
  }

  async function handleDatesSave(
    artworkId: string,
    confirmedProductionDate: string,
    confirmedDispatchDate: string
  ) {
    setBanner(null);
    try {
      const res = await fetch(`/api/artworks/${artworkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmed_production_date: confirmedProductionDate || null,
          confirmed_dispatch_date: confirmedDispatchDate || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to save schedule dates" });
        return;
      }
      setArtworks((prev) =>
        prev.map((a) => (a.id === artworkId ? json.data.artwork : a))
      );
      setBanner({ type: "success", text: "Confirmed production/dispatch dates updated." });
    } catch {
      setBanner({ type: "error", text: "Network error saving dates" });
    }
  }

  async function handleUploadReplacement(e: React.FormEvent) {
    e.preventDefault();
    if (!replacingArtwork || !replacementFile) return;
    setReplacing(true);
    setBanner(null);
    try {
      const formData = new FormData();
      formData.append("file", replacementFile);
      if (replacementNotes) formData.append("change_notes", replacementNotes);

      const res = await fetch(`/api/artworks/${replacingArtwork.id}`, {
        method: "PATCH",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Replacement upload failed" });
        return;
      }
      setArtworks((prev) =>
        prev.map((a) => (a.id === replacingArtwork.id ? json.data.artwork : a))
      );
      setReplacingArtwork(null);
      setReplacementFile(null);
      setReplacementNotes("");
      setBanner({
        type: "success",
        text: `Created v${json.data.artwork.currentVersion}. Prior approved version locked; re-approval required.`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error uploading replacement version" });
    } finally {
      setReplacing(false);
    }
  }

  async function handleOpenFile(artworkId: string, storagePath: string) {
    const res = await fetch(
      `/api/artworks/${artworkId}?path=${encodeURIComponent(storagePath)}`
    );
    const json = await res.json();
    if (res.ok && json.data?.signedUrl) {
      window.open(json.data.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      setBanner({ type: "error", text: json.error || "Failed to generate file preview link" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Packaging Artwork Vault
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Version-locked packaging proofs, Manager/Admin approval gates, and confirmed production &amp; dispatch schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Upload Artwork (v1)
        </button>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            banner.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["all", ...ARTWORK_STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                statusFilter === s
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {s === "all" ? "All" : ARTWORK_STATUS_LABELS[s as ArtworkStatus]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search product, SKU, deal..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pe-3 ps-9 text-sm"
          />
        </div>
      </div>

      {filteredArtworks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileImage className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No packaging artworks uploaded yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Upload label dielines or carton proofs linked to buyer opportunities.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredArtworks.map((art) => (
            <div
              key={art.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {art.productName}
                    </h3>
                    {art.skuCode && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {art.skuCode}
                      </span>
                    )}
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      v{art.currentVersion}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        STATUS_STYLES[art.status]
                      }`}
                    >
                      {art.status === "approved" && <Lock className="h-3 w-3" />}
                      {art.statusLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    {art.packagingFormat || "Packaging spec TBD"}
                    {art.dealId && (
                      <>
                        {" · "}
                        <Link
                          href={`/app/deals/${art.dealId}`}
                          className="font-medium text-teal-700 hover:underline"
                        >
                          {art.dealName || "View Opportunity"}
                        </Link>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={art.status}
                    onChange={(e) =>
                      handleStatusChange(art.id, e.target.value as ArtworkStatus)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    {ARTWORK_STATUSES.map((st) => (
                      <option
                        key={st}
                        value={st}
                        disabled={st === "approved" && !canApprove}
                      >
                        {ARTWORK_STATUS_LABELS[st]}
                        {st === "approved" && !canApprove ? " (Manager/Admin)" : ""}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setReplacingArtwork(art)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload v{art.currentVersion + 1}
                  </button>
                </div>
              </div>

              {/* Confirmed Production & Dispatch Schedule */}
              <div className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 sm:grid-cols-3">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <Calendar className="h-4 w-4 text-teal-700 shrink-0" />
                  <div className="w-full">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Confirmed Production Date
                    </span>
                    <input
                      type="date"
                      defaultValue={art.confirmedProductionDate || ""}
                      onBlur={(e) =>
                        handleDatesSave(
                          art.id,
                          e.target.value,
                          art.confirmedDispatchDate || ""
                        )
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" />
                  <div className="w-full">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Confirmed Dispatch Date
                    </span>
                    <input
                      type="date"
                      defaultValue={art.confirmedDispatchDate || ""}
                      onBlur={(e) =>
                        handleDatesSave(
                          art.id,
                          art.confirmedProductionDate || "",
                          e.target.value
                        )
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                </div>
                <div className="flex items-center text-[11px] text-slate-500">
                  Dates auto-save when edited. Uploading a replacement proof locks any previously approved snapshot and resets status to Internal Review.
                </div>
              </div>

              {/* Version History */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <History className="h-3.5 w-3.5" />
                  Proof Versions ({art.versions.length})
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {art.versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <span>v{v.versionNumber}</span>
                          {v.isLocked && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-800">
                              <Lock className="h-2.5 w-2.5" />
                              Locked
                            </span>
                          )}
                        </div>
                        <p className="truncate text-slate-600" title={v.fileName}>
                          {v.fileName}
                        </p>
                        {v.changeNotes && (
                          <p className="truncate text-[11px] text-slate-400">
                            {v.changeNotes}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenFile(art.id, v.storagePath)}
                        className="ms-2 shrink-0 rounded border border-slate-200 p-1.5 text-slate-600 hover:border-teal-600 hover:text-teal-700"
                        title="Open Signed File Preview"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload v1 Artwork Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Upload Packaging Artwork (v1)
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateArtwork} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Linked Opportunity
                </label>
                <select
                  value={dealId}
                  onChange={(e) => setDealId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No linked opportunity</option>
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    value={skuCode}
                    onChange={(e) => setSkuCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Packaging Format / Print Spec
                </label>
                <input
                  type="text"
                  placeholder="e.g. 500g Stand-up Pouch + Master Carton"
                  value={packagingFormat}
                  onChange={(e) => setPackagingFormat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Confirmed Production Date
                  </label>
                  <input
                    type="date"
                    value={prodDate}
                    onChange={(e) => setProdDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Confirmed Dispatch Date
                  </label>
                  <input
                    type="date"
                    value={dispatchDate}
                    onChange={(e) => setDispatchDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Artwork Proof File (PDF, PNG, JPEG, WebP · Max 20MB) *
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-xs text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={changeNotes}
                  onChange={(e) => setChangeNotes(e.target.value)}
                  placeholder="Initial packaging proof"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {creating ? "Uploading..." : "Upload Artwork"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Replacement Version Modal */}
      {replacingArtwork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Upload Artwork v{replacingArtwork.currentVersion + 1}
              </h2>
              <button
                type="button"
                onClick={() => setReplacingArtwork(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUploadReplacement} className="mt-4 space-y-3">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Uploading a new proof preserves and locks prior approved versions and resets status to{" "}
                <strong>Internal Review</strong> until re-approved.
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Replacement Proof File *
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setReplacementFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-xs text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Revision Notes
                </label>
                <input
                  type="text"
                  value={replacementNotes}
                  onChange={(e) => setReplacementNotes(e.target.value)}
                  placeholder="Describe barcode, nutrition panel, or language change"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReplacingArtwork(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={replacing}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {replacing ? "Uploading..." : `Save v${replacingArtwork.currentVersion + 1}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
