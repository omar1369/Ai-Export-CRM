"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Database,
  Globe2,
  PlusCircle,
  Search,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type {
  DiscoveryOverview,
  DuplicateCompanyCandidate,
} from "@/lib/services/discovery";
import type { DuplicateContactMatch } from "@/lib/services/capture";

interface DiscoveryWorkspaceViewProps {
  initialOverview: DiscoveryOverview;
}

interface PendingDuplicateReview {
  discoveredBuyerId: string;
  companyName: string;
  companyDuplicates: DuplicateCompanyCandidate[];
  contactDuplicates: DuplicateContactMatch[];
}

export function DiscoveryWorkspaceView({
  initialOverview,
}: DiscoveryWorkspaceViewProps) {
  const [overview, setOverview] = React.useState<DiscoveryOverview>(initialOverview);
  const [hsCode, setHsCode] = React.useState("190219");
  const [countryCode, setCountryCode] = React.useState("");
  const [productKeyword, setProductKeyword] = React.useState("");
  const [useSandboxPreview, setUseSandboxPreview] = React.useState(false);
  const [searching, setSearching] = React.useState(false);

  // Manual verified manifest entry
  const [manualHs, setManualHs] = React.useState("");
  const [manualCompany, setManualCompany] = React.useState("");
  const [manualCountry, setManualCountry] = React.useState("");
  const [manualEmail, setManualEmail] = React.useState("");
  const [manualContact, setManualContact] = React.useState("");
  const [manualSource, setManualSource] = React.useState(
    "Chamber of Commerce / Verified Importer Manifest"
  );
  const [addingManual, setAddingManual] = React.useState(false);

  // Status & duplicate review state
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [importingId, setImportingId] = React.useState<string | null>(null);
  const [duplicateReview, setDuplicateReview] =
    React.useState<PendingDuplicateReview | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/discovery/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hsCode,
          countryCode: countryCode || undefined,
          productKeyword: productKeyword || undefined,
          useSandboxPreview,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Search failed.");
      setOverview(json.data.overview);
      setStatusMessage(json.data.searchResult.statusMessage);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Discovery error.");
    } finally {
      setSearching(false);
    }
  }

  async function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    setAddingManual(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/discovery/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "manual_add",
          hsCode: manualHs,
          companyName: manualCompany,
          countryCode: manualCountry || null,
          contactName: manualContact || null,
          contactEmail: manualEmail || null,
          verificationSource: manualSource,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add prospect.");
      setOverview(json.data.overview);
      setManualCompany("");
      setManualEmail("");
      setManualContact("");
      setStatusMessage(
        "Recorded verified trade prospect. Run duplicate-checked CRM import below."
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error saving prospect."
      );
    } finally {
      setAddingManual(false);
    }
  }

  async function runImport(
    discoveredBuyerId: string,
    companyName: string,
    resolution: "auto_check" | "skip" | "link_existing_company" | "create_new",
    targetCompanyId?: string
  ) {
    setImportingId(discoveredBuyerId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/discovery/${discoveredBuyerId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolution, targetCompanyId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import check failed.");

      const outcome = json.data;
      if (outcome.status === "duplicate_review_required") {
        setDuplicateReview({
          discoveredBuyerId,
          companyName,
          companyDuplicates: outcome.companyDuplicates || [],
          contactDuplicates: outcome.contactDuplicates || [],
        });
      } else {
        setDuplicateReview(null);
        setStatusMessage(
          outcome.status === "skipped"
            ? `Skipped CRM import for "${companyName}".`
            : `Imported "${companyName}" into CRM Companies & Contacts (consent defaults to pending until verified).`
        );
      }

      const ovRes = await fetch("/api/discovery/search");
      const ovJson = await ovRes.json();
      if (ovRes.ok && ovJson.data) setOverview(ovJson.data);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImportingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verified Buyer Discovery (HS-Code)"
        description="Search authorized customs/trade intelligence providers by HS code, monitor API query quota per tenant, and run duplicate-checked imports into CRM."
        badge={
          <Badge
            variant={overview.providerStatus.configured ? "success" : "warning"}
          >
            {overview.providerStatus.configured
              ? `Live Provider: ${overview.providerStatus.providerName}`
              : "Trade API Key Unconfigured"}
          </Badge>
        }
      />

      {!overview.providerStatus.configured && (
        <Alert variant="warning">
          <AlertTitle>External TradeDataProvider Credentials Not Configured</AlertTitle>
          <AlertDescription className="text-xs space-y-1">
            <p>{overview.providerStatus.docsNote}</p>
            <p>
              Missing env vars:{" "}
              <code>{overview.providerStatus.missingEnvVars.join(", ")}</code>. No
              unverified web scraping is performed.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="danger">
          <AlertTitle>Notice</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {statusMessage && (
        <Alert variant="success">
          <AlertTitle>Discovery Update</AlertTitle>
          <AlertDescription>{statusMessage}</AlertDescription>
        </Alert>
      )}

      {/* Duplicate Resolution Guard Modal/Panel */}
      {duplicateReview && (
        <Card className="border-warning bg-warning/5">
          <CardHeader>
            <CardTitle className="text-base text-warning flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Duplicate Match Found — Explicit Choice Required (
              {duplicateReview.companyName})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-text-secondary">
              Dex AI never auto-merges or silently overwrites existing accounts.
              Choose how to handle this match:
            </p>

            {duplicateReview.companyDuplicates.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-text-primary">
                  Matching CRM Companies:
                </p>
                {duplicateReview.companyDuplicates.map((co) => (
                  <div
                    key={co.id}
                    className="p-2.5 rounded-control border border-border bg-white flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="text-xs">
                      <strong>{co.name}</strong> ({co.countryCode || "—"}) —{" "}
                      <span className="text-warning">{co.matchReason}</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        runImport(
                          duplicateReview.discoveredBuyerId,
                          duplicateReview.companyName,
                          "link_existing_company",
                          co.id
                        )
                      }
                    >
                      Link New Contact to This Company
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {duplicateReview.contactDuplicates.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-text-primary">
                  Matching CRM Contacts:
                </p>
                {duplicateReview.contactDuplicates.map((ct) => (
                  <div
                    key={ct.id}
                    className="p-2 rounded-control border border-border bg-white text-xs flex items-center justify-between"
                  >
                    <span>
                      <strong>{ct.fullName}</strong> ({ct.email || ct.phone || "No email"})
                      {" — "}
                      <span className="text-warning">{ct.matchReason}</span>
                    </span>
                    <Link
                      href={`/app/contacts/${ct.id}`}
                      className="text-primary underline font-semibold"
                    >
                      View Existing Contact
                    </Link>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  runImport(
                    duplicateReview.discoveredBuyerId,
                    duplicateReview.companyName,
                    "skip"
                  )
                }
              >
                Skip Import
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  runImport(
                    duplicateReview.discoveredBuyerId,
                    duplicateReview.companyName,
                    "create_new"
                  )
                }
              >
                Create Separate Company & Contact Anyway
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: HS-Code Search + Manual Manifest + Quota Ledger */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Search className="h-4 w-4 text-primary" />
                HS-Code Importer Lookup
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearch} className="space-y-3">
                <Input
                  required
                  value={hsCode}
                  onChange={(e) => setHsCode(e.target.value)}
                  placeholder="HS Code (e.g. 190219 or 200290)"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    maxLength={2}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                    placeholder="Country (DE, SA)"
                  />
                  <Input
                    value={productKeyword}
                    onChange={(e) => setProductKeyword(e.target.value)}
                    placeholder="Product keyword"
                  />
                </div>
                {!overview.providerStatus.configured && (
                  <label className="flex items-start gap-2 text-xs text-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useSandboxPreview}
                      onChange={(e) => setUseSandboxPreview(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Inspect isolated <strong>Sandbox Schema Fixtures</strong>{" "}
                      (visibly marked; non-importable into live contacts).
                    </span>
                  </label>
                )}
                <Button type="submit" disabled={searching} className="w-full">
                  <Globe2 className="h-4 w-4 me-1.5" />
                  {searching ? "Querying Provider..." : "Search Verified Importers"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <PlusCircle className="h-4 w-4 text-primary" />
                Add Verified Manifest Prospect
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddManual} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    value={manualHs}
                    onChange={(e) => setManualHs(e.target.value)}
                    placeholder="HS Code (190219)"
                  />
                  <Input
                    maxLength={2}
                    value={manualCountry}
                    onChange={(e) => setManualCountry(e.target.value.toUpperCase())}
                    placeholder="Country (DE)"
                  />
                </div>
                <Input
                  required
                  value={manualCompany}
                  onChange={(e) => setManualCompany(e.target.value)}
                  placeholder="Importer Company Legal Name"
                />
                <Input
                  value={manualContact}
                  onChange={(e) => setManualContact(e.target.value)}
                  placeholder="Buyer Contact Name"
                />
                <Input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="Verified Corporate Email"
                />
                <Input
                  required
                  value={manualSource}
                  onChange={(e) => setManualSource(e.target.value)}
                  placeholder="Verification Source"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={addingManual}
                  className="w-full"
                >
                  {addingManual ? "Saving..." : "Stage Prospect for Duplicate Check"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                Discovery Quota & Query Ledger
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 rounded-control bg-surface-subtle border border-border">
                  <p className="text-[11px] text-text-muted">Live Units (Month)</p>
                  <p className="text-lg font-bold text-text-primary tabular-nums">
                    {overview.quotaSummary.monthUnitsUsed}
                  </p>
                </div>
                <div className="p-2.5 rounded-control bg-surface-subtle border border-border">
                  <p className="text-[11px] text-text-muted">Total Logged Queries</p>
                  <p className="text-lg font-bold text-text-primary tabular-nums">
                    {overview.quotaSummary.totalQueries}
                  </p>
                </div>
              </div>
              {overview.quotaLedger.slice(0, 5).map((q) => (
                <div
                  key={q.id}
                  className="text-xs flex items-center justify-between border-b border-border pb-1.5"
                >
                  <span>
                    HS <strong>{q.hsCode}</strong>{" "}
                    {q.targetCountryCode ? `(${q.targetCountryCode})` : ""}
                  </span>
                  <span className="text-text-muted tabular-nums">
                    {q.isSandbox ? "Sandbox" : `${q.unitsConsumed} unit`} •{" "}
                    {q.resultsReturned} res
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right 2 Columns: Staged Verified Buyer Queue */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>
                  Discovered Trade Prospects ({overview.discoveredBuyers.length})
                </span>
                <span className="text-xs font-normal text-text-muted">
                  Duplicate check precedes all CRM imports
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {overview.discoveredBuyers.length === 0 ? (
                <p className="text-sm text-text-muted py-6 text-center">
                  No staged trade prospects yet. Run an HS-code lookup or add a
                  verified manifest buyer to test duplicate-checked CRM onboarding.
                </p>
              ) : (
                overview.discoveredBuyers.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-control border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Building2 className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-semibold text-sm text-text-primary">
                          {b.companyName}
                        </span>
                        {b.countryCode && (
                          <Badge variant="outline">{b.countryCode}</Badge>
                        )}
                        <Badge variant="secondary">HS {b.hsCode}</Badge>
                        {b.isFixtureSample ? (
                          <Badge variant="warning">Sandbox Fixture</Badge>
                        ) : (
                          <Badge variant="success">Verified Record</Badge>
                        )}
                        <Badge variant="outline">{b.importStatus}</Badge>
                      </div>
                      <p className="text-xs text-text-secondary">
                        {b.contactName || "Procurement Desk"}
                        {b.contactEmail ? ` • ${b.contactEmail}` : ""}
                        {b.shipmentCount12m !== null
                          ? ` • ${b.shipmentCount12m} shipments (12m)`
                          : ""}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        Source: {b.verificationSource}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {b.importStatus === "imported" && b.importedContactId ? (
                        <Link
                          href={`/app/contacts/${b.importedContactId}`}
                          className="text-xs font-semibold text-primary underline"
                        >
                          Open CRM Contact →
                        </Link>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={
                            importingId === b.id || b.importStatus === "skipped"
                          }
                          onClick={() =>
                            runImport(b.id, b.companyName, "auto_check")
                          }
                        >
                          <UserPlus className="h-3.5 w-3.5 me-1.5" />
                          {importingId === b.id
                            ? "Checking..."
                            : b.importStatus === "skipped"
                              ? "Skipped"
                              : "Check & Import"}
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
