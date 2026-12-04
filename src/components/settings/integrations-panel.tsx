"use client";

import { useState } from "react";
import {
  Mail,
  ShieldCheck,
  RefreshCw,
  Trash2,
  Download,
  Database,
  AlertTriangle,
  Link2,
} from "lucide-react";
import {
  EMAIL_PROVIDERS,
  EMAIL_PROVIDER_LABELS,
  EmailProvider,
  SOURCE_MODES,
  SOURCE_MODE_LABELS,
  SourceMode,
  SourceOfTruthEntity,
} from "@/lib/validation/integrations";
import { TenantIntegrationsOverview } from "@/lib/services/integrations";
import { Role } from "@/lib/auth/permissions";

interface IntegrationsPanelProps {
  initialOverview: TenantIntegrationsOverview;
  currentUserRole: Role;
}

export function IntegrationsPanel({
  initialOverview,
  currentUserRole,
}: IntegrationsPanelProps) {
  const isAdmin = currentUserRole === "admin";
  const [overview, setOverview] =
    useState<TenantIntegrationsOverview>(initialOverview);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [savingEntity, setSavingEntity] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function refreshOverview() {
    const res = await fetch("/api/integrations");
    const json = await res.json();
    if (res.ok && json.data) {
      setOverview(json.data);
    }
  }

  async function handleSelectProvider(provider: EmailProvider) {
    if (!isAdmin) return;
    setBanner(null);
    const res = await fetch("/api/integrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ type: "error", text: json.error || "Failed to switch provider" });
      return;
    }
    await refreshOverview();
    setBanner({
      type: "success",
      text: `Workspace active email provider set to ${EMAIL_PROVIDER_LABELS[provider]}.`,
    });
  }

  async function handleSyncNow() {
    setSyncing(true);
    setBanner(null);
    try {
      const res = await fetch("/api/integrations/email/sync", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Inbox sync failed" });
        return;
      }
      await refreshOverview();
      setBanner({
        type: "success",
        text: `Synced ${json.data.syncedCount} allowlisted CRM messages (${json.data.skippedNonContactCount} personal/non-contact messages skipped).`,
      });
    } catch {
      setBanner({ type: "error", text: "Network error during inbox sync" });
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/integrations/email/sync", {
        method: "DELETE",
      });
      if (!res.ok) {
        setBanner({ type: "error", text: "Failed to disconnect mailbox" });
        return;
      }
      await refreshOverview();
      setBanner({
        type: "success",
        text: "Disconnected mailbox and purged encrypted OAuth tokens.",
      });
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleSaveMapping(
    entityType: SourceOfTruthEntity,
    sourceMode: SourceMode,
    providerLabel: string
  ) {
    if (!isAdmin) return;
    setSavingEntity(entityType);
    setBanner(null);
    try {
      const res = await fetch("/api/integrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity_type: entityType,
          source_mode: sourceMode,
          provider_label: providerLabel || null,
          field_mapping: {},
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: json.error || "Failed to update mapping" });
        return;
      }
      await refreshOverview();
      setBanner({ type: "success", text: `Saved ${entityType} source-of-truth setting.` });
    } finally {
      setSavingEntity(null);
    }
  }

  function handleDownloadCsvTemplate(filename: string, csvContent: string) {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* 1. Single-Provider Encrypted OAuth 2.0 Inbox Sync */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-teal-700" />
              <h3 className="text-base font-semibold text-slate-900">
                Single-Provider OAuth 2.0 Inbox Sync
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              AES-256-GCM encrypted mailbox tokens synced strictly against your organization&apos;s{" "}
              <strong>{overview.allowlistedContactsCount}</strong> CRM contact emails. Personal mail is dropped automatically.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
            <ShieldCheck className="h-3 w-3" />
            Contact-Allowlist Guard Active
          </span>
        </div>

        {/* Single-provider selector (Admin only) */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Active Workspace Email Provider (Single Provider Policy)
            </label>
            <select
              disabled={!isAdmin}
              value={overview.activeProvider}
              onChange={(e) =>
                handleSelectProvider(e.target.value as EmailProvider)
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium disabled:bg-slate-100"
            >
              {EMAIL_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {EMAIL_PROVIDER_LABELS[p]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end text-xs text-slate-500">
            Synced buyer messages stored in CRM:{" "}
            <strong className="ms-1 text-slate-900">
              {overview.syncedMessagesCount}
            </strong>
          </div>
        </div>

        {!overview.oauthReadiness.isConfigured && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <strong>OAuth Client Credentials Required:</strong> Add{" "}
              <code className="font-mono font-semibold">
                {overview.oauthReadiness.missingEnvVars.join(", ")}
              </code>{" "}
              in your server environment to enable live user consent redirect.
            </div>
          </div>
        )}

        {overview.connection ? (
          <div className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-emerald-950">
                Connected: {overview.connection.accountEmail} (
                {overview.connection.providerLabel})
              </div>
              <div className="text-emerald-800">
                Last Sync:{" "}
                {overview.connection.lastSyncedAt
                  ? overview.connection.lastSyncedAt.slice(0, 16).replace("T", " ")
                  : "Not synced yet"}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncNow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
                />
                {syncing ? "Syncing..." : "Sync Allowlisted Mail"}
              </button>
              <button
                type="button"
                disabled={disconnecting}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Disconnect
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 p-4">
            <div className="text-xs text-slate-600">
              No personal mailbox connected yet. Click Connect to authorize read-only allowlist sync and optional human-confirmed email sending.
            </div>
            <a
              href="/api/integrations/email/connect"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Link2 className="h-3.5 w-3.5" />
              Connect {overview.activeProvider === "gmail" ? "Gmail" : "Outlook"} (OAuth 2.0)
            </a>
          </div>
        )}
      </div>

      {/* 2. Source-of-Truth Mapping Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-teal-700" />
              <h3 className="text-base font-semibold text-slate-900">
                Tenant Source-of-Truth &amp; Backoffice Sync Mapping
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Define whether each export dataset is mastered natively in Dex AI or synchronized via CSV / ERP / Carrier APIs.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {overview.sourceMappings.map((m) => (
            <div
              key={m.entityType}
              className="grid gap-3 rounded-lg border border-slate-200 p-3 text-xs sm:grid-cols-12 sm:items-center"
            >
              <div className="font-semibold text-slate-900 sm:col-span-4">
                {m.entityLabel}
              </div>
              <div className="sm:col-span-4">
                <select
                  disabled={!isAdmin || savingEntity === m.entityType}
                  value={m.sourceMode}
                  onChange={(e) =>
                    handleSaveMapping(
                      m.entityType,
                      e.target.value as SourceMode,
                      m.providerLabel || ""
                    )
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                >
                  {SOURCE_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {SOURCE_MODE_LABELS[mode]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <input
                  type="text"
                  disabled={!isAdmin}
                  defaultValue={m.providerLabel || ""}
                  placeholder="Optional ERP / Carrier system name"
                  onBlur={(e) => {
                    if (e.target.value !== (m.providerLabel || "")) {
                      void handleSaveMapping(
                        m.entityType,
                        m.sourceMode,
                        e.target.value
                      );
                    }
                  }}
                  className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Pilot CSV Templates */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          Standardized Export CSV Templates
        </h3>
        <div className="grid gap-3 md:grid-cols-3">
          {overview.csvTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-3"
            >
              <div>
                <div className="font-semibold text-slate-900">{tpl.title}</div>
                <p className="mt-1 text-slate-600">{tpl.description}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleDownloadCsvTemplate(tpl.filename, tpl.csvContent)
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5 text-teal-700" />
                Download CSV
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
