"use client";

import { useState, useRef } from "react";
import {
  FileCheck2,
  Upload,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Trash2,
  Plus,
  X,
} from "lucide-react";
import {
  EXPORT_DOCUMENT_LABELS,
  ExportDocumentType,
  STANDARD_CHECKLIST_TYPES,
} from "@/lib/validation/export-documents";
import type { OrderDocumentRecord } from "@/lib/services/export-documents";

interface ExportDocumentsChecklistProps {
  orderId: string;
  orderBuyerName: string | null;
  orderTotalQty: number;
  initialDocuments: OrderDocumentRecord[];
}

export function ExportDocumentsChecklist({
  orderId,
  orderBuyerName,
  orderTotalQty,
  initialDocuments,
}: ExportDocumentsChecklistProps) {
  const [documents, setDocuments] = useState<OrderDocumentRecord[]>(initialDocuments);
  const [showModal, setShowModal] = useState(false);
  const [docType, setDocType] = useState<ExportDocumentType>("packing_list");
  const [title, setTitle] = useState(EXPORT_DOCUMENT_LABELS.packing_list);
  const [docNumber, setDocNumber] = useState("");
  const [issuedDate, setIssuedDate] = useState("");
  const [declaredBuyer, setDeclaredBuyer] = useState(orderBuyerName || "");
  const [declaredQty, setDeclaredQty] = useState(String(orderTotalQty || ""));
  const [declaredWeight, setDeclaredWeight] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const docsByType = new Map<ExportDocumentType, OrderDocumentRecord[]>();
  for (const doc of documents) {
    const list = docsByType.get(doc.documentType) || [];
    list.push(doc);
    docsByType.set(doc.documentType, list);
  }

  const coveredStandardCount = STANDARD_CHECKLIST_TYPES.filter(
    (t) => (docsByType.get(t) || []).length > 0
  ).length;

  function openUploadFor(type: ExportDocumentType) {
    setDocType(type);
    setTitle(EXPORT_DOCUMENT_LABELS[type]);
    setDocNumber("");
    setIssuedDate("");
    setDeclaredBuyer(orderBuyerName || "");
    setDeclaredQty(orderTotalQty > 0 ? String(orderTotalQty) : "");
    setDeclaredWeight("");
    setSelectedFile(null);
    setNotice(null);
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("document_type", docType);
      fd.append("title", title.trim() || EXPORT_DOCUMENT_LABELS[docType]);
      fd.append("status", selectedFile ? "issued" : "draft");
      if (docNumber.trim()) fd.append("document_number", docNumber.trim());
      if (issuedDate) fd.append("issued_date", issuedDate);
      if (declaredBuyer.trim()) fd.append("declared_buyer_name", declaredBuyer.trim());
      if (declaredQty.trim()) fd.append("declared_total_qty", declaredQty.trim());
      if (declaredWeight.trim()) fd.append("declared_weight_kg", declaredWeight.trim());
      if (selectedFile) fd.append("file", selectedFile);

      const res = await fetch(`/api/orders/${orderId}/documents`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: json.error || "Failed to save export document." });
        return;
      }

      setDocuments((prev) => [json.data.document, ...prev]);
      setShowModal(false);
      setNotice({ type: "success", text: `Saved ${json.data.document.title}.` });
    } catch {
      setNotice({ type: "error", text: "Network error uploading export document." });
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(docId: string) {
    setNotice(null);
    const res = await fetch(`/api/orders/${orderId}/documents/${docId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verify: true }),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || "Failed to verify document." });
      return;
    }
    setDocuments((prev) => prev.map((d) => (d.id === docId ? json.data.document : d)));
  }

  async function handlePreview(docId: string) {
    const res = await fetch(`/api/orders/${orderId}/documents/${docId}`);
    const json = await res.json();
    if (res.ok && json.data?.signedUrl) {
      window.open(json.data.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      setNotice({ type: "error", text: json.error || "File preview unavailable." });
    }
  }

  async function handleDelete(docId: string) {
    const res = await fetch(`/api/orders/${orderId}/documents/${docId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <FileCheck2 className="h-4 w-4 text-teal-700" />
            Export Document Checklist ({coveredStandardCount}/{STANDARD_CHECKLIST_TYPES.length})
          </h2>
          <p className="text-xs text-slate-500">
            Attach shipping papers and validate buyer name &amp; total quantity against this order before dispatch.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openUploadFor("other")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Document
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs ${
            notice.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {STANDARD_CHECKLIST_TYPES.map((type) => {
          const matched = docsByType.get(type) || [];
          const primary = matched[0] || null;
          return (
            <div key={type} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {primary?.status === "verified" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : primary ? (
                    <FileCheck2 className="h-4 w-4 text-teal-700 shrink-0" />
                  ) : (
                    <span className="h-4 w-4 rounded-full border border-dashed border-slate-300 inline-block shrink-0" />
                  )}
                  <span className="font-semibold text-slate-900">
                    {EXPORT_DOCUMENT_LABELS[type]}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      primary?.status === "verified"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : primary
                          ? "border-sky-200 bg-sky-50 text-sky-800"
                          : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    {primary ? primary.status : "missing"}
                  </span>
                  {primary?.documentNumber && (
                    <span className="font-mono text-[11px] text-slate-500">
                      #{primary.documentNumber}
                    </span>
                  )}
                </div>

                {primary && primary.warnings.length > 0 && (
                  <ul className="space-y-0.5 ps-6">
                    {primary.warnings.map((w, idx) => (
                      <li key={idx} className="flex items-center gap-1 text-[11px] text-amber-800">
                        <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {primary?.storagePath && (
                  <button
                    type="button"
                    onClick={() => handlePreview(primary.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3 w-3" />
                    View
                  </button>
                )}
                {primary && primary.status !== "verified" && (
                  <button
                    type="button"
                    onClick={() => handleVerify(primary.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Verify
                  </button>
                )}
                {primary && (
                  <button
                    type="button"
                    onClick={() => handleDelete(primary.id)}
                    className="inline-flex items-center rounded-md border border-slate-200 p-1 text-slate-400 hover:text-rose-600"
                    title="Remove document"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openUploadFor(type)}
                  className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                >
                  <Upload className="h-3 w-3" />
                  {primary ? "Replace" : "Attach"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Upload / Attach Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Attach Export Document
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Document Type</span>
                  <select
                    value={docType}
                    onChange={(e) => {
                      const next = e.target.value as ExportDocumentType;
                      setDocType(next);
                      setTitle(EXPORT_DOCUMENT_LABELS[next]);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    {Object.entries(EXPORT_DOCUMENT_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Document Number</span>
                  <input
                    type="text"
                    value={docNumber}
                    onChange={(e) => setDocNumber(e.target.value)}
                    placeholder="e.g. BL-2027-001"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Declared Buyer</span>
                  <input
                    type="text"
                    value={declaredBuyer}
                    onChange={(e) => setDeclaredBuyer(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Declared Qty</span>
                  <input
                    type="number"
                    step="0.01"
                    value={declaredQty}
                    onChange={(e) => setDeclaredQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Weight (kg)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={declaredWeight}
                    onChange={(e) => setDeclaredWeight(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Issued Date</span>
                  <input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">File (PDF/Image, max 20MB)</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-[11px]"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-4 py-1.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Document"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
