"use client";

import * as React from "react";
import Link from "next/link";
import {
  UploadCloud,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Download,
  ShieldCheck,
  Users,
  RefreshCw,
} from "lucide-react";
import {
  CRM_IMPORT_FIELDS,
  CRM_IMPORT_FIELD_LABELS,
  CrmImportField,
  ImportResolutionAction,
} from "@/lib/validation/imports";
import { buildCsvReport, guessColumnMapping, parseCsvText } from "@/lib/utils/csv";
import { ImportBatchDetail, ImportBatchSummary } from "@/lib/services/imports";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";

interface CsvImportWizardProps {
  initialBatches: ImportBatchSummary[];
}

type WizardStep = "upload" | "map" | "review" | "summary";

const STEP_LABELS: Array<{ key: WizardStep; num: number; label: string }> = [
  { key: "upload", num: 1, label: "Upload CSV" },
  { key: "map", num: 2, label: "Map Columns" },
  { key: "review", num: 3, label: "Review & Duplicates" },
  { key: "summary", num: 4, label: "Import Summary" },
];

export function CsvImportWizard({ initialBatches }: CsvImportWizardProps) {
  const [step, setStep] = React.useState<WizardStep>("upload");
  const [batches, setBatches] = React.useState<ImportBatchSummary[]>(initialBatches);

  // Parsed CSV state
  const [fileName, setFileName] = React.useState("");
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [parsedRows, setParsedRows] = React.useState<Record<string, string>[]>([]);
  const [columnMapping, setColumnMapping] = React.useState<Partial<Record<CrmImportField, string | null>>>({});

  // Staged & committed batch state
  const [stagedBatch, setStagedBatch] = React.useState<ImportBatchDetail | null>(null);
  const [resolutions, setResolutions] = React.useState<Record<string, ImportResolutionAction>>({});
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setErrorMsg(null);

    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("CSV file exceeds the 5 MB limit. Split large lists into batches of up to 1,000 rows.");
      return;
    }

    try {
      const text = await file.text();
      const { headers: parsedHeaders, rows } = parseCsvText(text);
      if (parsedHeaders.length === 0 || rows.length === 0) {
        setErrorMsg("The selected CSV file appears empty or missing data rows.");
        return;
      }
      if (rows.length > 1000) {
        setErrorMsg(
          `Your file contains ${rows.length} rows. Maximum supported batch size is 1,000 rows.`
        );
        return;
      }

      setFileName(file.name);
      setHeaders(parsedHeaders);
      setParsedRows(rows);
      setColumnMapping(guessColumnMapping(parsedHeaders));
      setStep("map");
    } catch {
      setErrorMsg("Could not read or parse the selected CSV file.");
    }
  };

  const handleDownloadSampleCsv = () => {
    const sample = buildCsvReport(
      ["Company Name", "Full Name", "Job Title", "Email", "Phone", "Country Code", "City", "Lead Source", "Notes"],
      [
        [
          "Example Food Importers Ltd",
          "Tariq Al-Mansoor",
          "Purchasing Director",
          "tariq@examplefoods.ae",
          "+971 50 555 0101",
          "AE",
          "Dubai",
          "outbound",
          "Interested in 20ft container mixed cartons",
        ],
      ]
    );
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dex_ai_customer_import_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStageAndValidate = async () => {
    if (!columnMapping.full_name) {
      setErrorMsg("Please map 'Contact Full Name' before continuing.");
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const cleanMapping: Record<string, string | null> = {};
      for (const field of CRM_IMPORT_FIELDS) {
        cleanMapping[field] = columnMapping[field] || null;
      }

      const res = await fetch("/api/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_name: fileName || "customers.csv",
          column_mapping: cleanMapping,
          rows: parsedRows,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to validate CSV import");
      }

      const batch: ImportBatchDetail = json.data.batch;
      setStagedBatch(batch);

      const initialRes: Record<string, ImportResolutionAction> = {};
      for (const r of batch.rows) {
        initialRes[r.id] =
          r.resolutionAction === "pending" ? "create_new" : r.resolutionAction;
      }
      setResolutions(initialRes);
      setStep("review");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to stage CSV");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCommitBatch = async () => {
    if (!stagedBatch) return;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/imports/${stagedBatch.id}/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolutions }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to commit CSV import");
      }

      const completed: ImportBatchDetail = json.data.batch;
      setStagedBatch(completed);
      setBatches((prev) => [
        {
          id: completed.id,
          organizationId: completed.organizationId,
          fileName: completed.fileName,
          status: completed.status,
          totalRows: completed.totalRows,
          importedCount: completed.importedCount,
          skippedDuplicateCount: completed.skippedDuplicateCount,
          errorCount: completed.errorCount,
          completedAt: completed.completedAt,
          createdAt: completed.createdAt,
        },
        ...prev.filter((b) => b.id !== completed.id),
      ]);
      setStep("summary");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to complete import");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadResultReport = () => {
    if (!stagedBatch) return;
    const csv = buildCsvReport(
      ["Row #", "Contact Name", "Company Name", "Email", "Phone", "Resolution", "Outcome", "Errors / Match Notes"],
      stagedBatch.rows.map((r) => [
        r.rowNumber,
        r.mappedData.full_name,
        r.mappedData.company_name,
        r.mappedData.email,
        r.mappedData.phone,
        r.resolutionAction,
        r.outcome,
        r.errorMessage || r.validationErrors.join("; ") || r.duplicateMatchInfo?.reason || "",
      ])
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `import_report_${stagedBatch.fileName}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetWizard = () => {
    setStep("upload");
    setFileName("");
    setHeaders([]);
    setParsedRows([]);
    setColumnMapping({});
    setStagedBatch(null);
    setResolutions({});
    setErrorMsg(null);
  };

  const reviewStats = React.useMemo(() => {
    if (!stagedBatch) return { clean: 0, duplicates: 0, errors: 0 };
    let clean = 0;
    let duplicates = 0;
    let errors = 0;
    for (const r of stagedBatch.rows) {
      if (r.validationErrors.length > 0) errors++;
      else if (r.duplicateMatchInfo) duplicates++;
      else clean++;
    }
    return { clean, duplicates, errors };
  }, [stagedBatch]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Customer CSV Import
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Import existing buyers and contacts safely with column mapping and duplicate protection.
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={handleDownloadSampleCsv} className="gap-1.5">
          <Download className="h-3.5 w-3.5" />
          Download Blank CSV Template
        </Button>
      </div>

      {/* Horizontal 4-Step Stepper */}
      <Card className="p-4 border-border bg-surface">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEP_LABELS.map((s) => {
            const isCurrent = step === s.key;
            const currentIdx = STEP_LABELS.findIndex((x) => x.key === step);
            const itemIdx = STEP_LABELS.findIndex((x) => x.key === s.key);
            const isDone = itemIdx < currentIdx;

            return (
              <div
                key={s.key}
                className={`flex items-center gap-2.5 rounded-control px-3 py-2 border text-xs ${
                  isCurrent
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : isDone
                    ? "border-success/30 bg-success/5 text-success font-medium"
                    : "border-border bg-surface-subtle text-text-muted"
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    isCurrent
                      ? "bg-primary text-primary-foreground"
                      : isDone
                      ? "bg-success text-success-foreground"
                      : "bg-surface-muted text-text-secondary"
                  }`}
                >
                  {s.num}
                </span>
                <span className="truncate">{s.label}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {errorMsg && (
        <Alert variant="danger">
          <p className="text-xs">{errorMsg}</p>
        </Alert>
      )}

      {/* STEP 1: UPLOAD CSV */}
      {step === "upload" && (
        <div className="space-y-6">
          <Card className="p-8 border-2 border-dashed border-border bg-surface text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <UploadCloud className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-text-primary">
                Upload Existing Buyer Spreadsheet (.csv)
              </h2>
              <p className="text-xs text-text-secondary max-w-md mx-auto">
                Up to 1,000 rows per batch (max 5 MB). Duplicate matches are flagged side-by-side for human confirmation and never silently overwrite existing accounts.
              </p>
            </div>
            <div className="flex justify-center">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-button bg-primary text-primary-foreground text-xs font-semibold cursor-pointer hover:bg-primary/90 transition-colors">
                <UploadCloud className="h-4 w-4" />
                Select CSV File
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </Card>

          {/* Recent Import Batches */}
          <Card className="p-5 border-border bg-surface space-y-3">
            <h3 className="text-sm font-bold text-text-primary">Recent Import Batches</h3>
            {batches.length === 0 ? (
              <p className="text-xs text-text-muted italic py-3">
                No CSV imports have been run in this organization yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b text-text-muted">
                    <tr>
                      <th className="py-2 pe-4">File Name</th>
                      <th className="py-2 pe-4">Status</th>
                      <th className="py-2 pe-4">Rows</th>
                      <th className="py-2 pe-4">Imported</th>
                      <th className="py-2 pe-4">Skipped</th>
                      <th className="py-2 pe-4">Errors</th>
                      <th className="py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {batches.map((b) => (
                      <tr key={b.id}>
                        <td className="py-2.5 pe-4 font-medium text-text-primary">{b.fileName}</td>
                        <td className="py-2.5 pe-4">
                          <Badge variant={b.status === "completed" ? "success" : "secondary"} className="text-[10px]">
                            {b.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 pe-4 tabular-nums">{b.totalRows}</td>
                        <td className="py-2.5 pe-4 tabular-nums text-success font-semibold">{b.importedCount}</td>
                        <td className="py-2.5 pe-4 tabular-nums text-warning">{b.skippedDuplicateCount}</td>
                        <td className="py-2.5 pe-4 tabular-nums text-danger">{b.errorCount}</td>
                        <td className="py-2.5 text-text-muted">{new Date(b.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* STEP 2: MAP COLUMNS */}
      {step === "map" && (
        <Card className="p-6 border-border bg-surface space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3">
            <div>
              <h2 className="text-base font-bold text-text-primary">Map CSV Columns to CRM Fields</h2>
              <p className="text-xs text-text-secondary">
                File: <strong>{fileName}</strong> ({parsedRows.length} rows detected)
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={resetWizard} className="gap-1">
              <ArrowLeft className="h-3.5 w-3.5" />
              Choose Different File
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CRM_IMPORT_FIELDS.map((field) => {
              const meta = CRM_IMPORT_FIELD_LABELS[field];
              const selectedHeader = columnMapping[field] || "";
              const previewVal = selectedHeader ? parsedRows[0]?.[selectedHeader] : "";

              return (
                <div key={field} className="rounded-control border border-border p-3 space-y-1.5 bg-surface-subtle">
                  <label className="text-xs font-semibold text-text-primary flex items-center justify-between">
                    <span>
                      {meta.label}
                      {meta.required && <span className="text-danger ms-1">*</span>}
                    </span>
                    {selectedHeader && (
                      <Badge variant="success" className="text-[10px]">
                        Mapped
                      </Badge>
                    )}
                  </label>
                  <select
                    value={selectedHeader}
                    onChange={(e) =>
                      setColumnMapping((prev) => ({
                        ...prev,
                        [field]: e.target.value || null,
                      }))
                    }
                    className="w-full rounded-md border border-input bg-surface px-2.5 py-1.5 text-xs"
                  >
                    <option value="">— Do not import —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  {previewVal && (
                    <div className="text-[11px] text-text-muted truncate">
                      Sample row 1: <span className="font-mono text-text-secondary">{previewVal}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button type="button" onClick={handleStageAndValidate} disabled={isProcessing} className="gap-1.5">
              {isProcessing ? "Validating & Checking Duplicates..." : "Validate & Check Duplicates"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3: REVIEW VALIDATION & DUPLICATES */}
      {step === "review" && stagedBatch && (
        <div className="space-y-4">
          <Alert variant="warning">
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldCheck className="h-4 w-4 text-warning shrink-0 mt-0.5" />
              <div>
                <strong>Duplicate Guardrail Active:</strong> Existing workspace contacts and companies are{" "}
                <strong>never silently overwritten</strong>. Choose whether each matched row should skip, link a new contact to an existing company, or create a separate record.
              </div>
            </div>
          </Alert>

          <div className="grid grid-cols-3 gap-3">
            <Card className="p-3 border-success/30 bg-success/5">
              <span className="text-[11px] text-success font-medium block">Clean Ready Rows</span>
              <span className="text-xl font-bold tabular-nums text-success">{reviewStats.clean}</span>
            </Card>
            <Card className="p-3 border-warning/30 bg-warning/5">
              <span className="text-[11px] text-warning font-medium block">Duplicate Matches Flagged</span>
              <span className="text-xl font-bold tabular-nums text-text-primary">{reviewStats.duplicates}</span>
            </Card>
            <Card className="p-3 border-danger/30 bg-danger/5">
              <span className="text-[11px] text-danger font-medium block">Validation Errors</span>
              <span className="text-xl font-bold tabular-nums text-danger">{reviewStats.errors}</span>
            </Card>
          </div>

          <Card className="overflow-hidden border-border">
            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-muted/70 text-text-muted border-b sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">Row</th>
                    <th className="py-2.5 px-3">Incoming Contact & Company</th>
                    <th className="py-2.5 px-3">Validation / Existing Match</th>
                    <th className="py-2.5 px-3">Human Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {stagedBatch.rows.map((r) => {
                    const hasErr = r.validationErrors.length > 0;
                    const dup = r.duplicateMatchInfo;

                    return (
                      <tr key={r.id} className={hasErr ? "bg-danger/5" : dup ? "bg-warning/5" : ""}>
                        <td className="py-3 px-3 font-mono text-text-muted tabular-nums">#{r.rowNumber}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-text-primary">
                            {r.mappedData.full_name || "(Missing Name)"}
                          </div>
                          <div className="text-[11px] text-text-secondary">
                            {r.mappedData.company_name || "No company"}
                            {r.mappedData.country_code ? ` • ${r.mappedData.country_code}` : ""}
                          </div>
                          <div className="text-[11px] text-text-muted font-mono">
                            {[r.mappedData.email, r.mappedData.phone].filter(Boolean).join(" | ") || "No email/phone"}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {hasErr ? (
                            <div className="text-danger flex items-start gap-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                              <span>{r.validationErrors.join(" ")}</span>
                            </div>
                          ) : dup ? (
                            <div className="space-y-0.5">
                              <Badge variant="warning" className="text-[10px]">
                                Match Found
                              </Badge>
                              <div className="text-[11px] text-text-primary">{dup.reason}</div>
                              {dup.matchedContactName && (
                                <div className="text-[10px] text-text-muted">
                                  Existing Contact: {dup.matchedContactName}
                                </div>
                              )}
                            </div>
                          ) : (
                            <Badge variant="success" className="text-[10px]">
                              Clean New Record
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {hasErr ? (
                            <Badge variant="danger" className="text-[10px]">
                              Auto-Skipped (Error)
                            </Badge>
                          ) : (
                            <select
                              value={resolutions[r.id] || "create_new"}
                              onChange={(e) =>
                                setResolutions((prev) => ({
                                  ...prev,
                                  [r.id]: e.target.value as ImportResolutionAction,
                                }))
                              }
                              className="rounded-md border border-input bg-surface px-2.5 py-1.5 text-xs"
                            >
                              <option value="skip">Skip Duplicate (Keep Existing)</option>
                              {dup?.matchedCompanyId && (
                                <option value="link_existing_company">
                                  Add Contact to Existing Company ({dup.matchedCompanyName})
                                </option>
                              )}
                              {dup ? (
                                <option value="create_separate">Create Separate Record</option>
                              ) : (
                                <option value="create_new">Create New Record</option>
                              )}
                            </select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep("map")}>
              <ArrowLeft className="h-4 w-4 me-1.5" />
              Back to Mapping
            </Button>
            <Button type="button" onClick={handleCommitBatch} disabled={isProcessing} className="gap-1.5">
              {isProcessing ? "Importing Approved Rows..." : "Commit Approved Import"}
              <CheckCircle2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: SUMMARY */}
      {step === "summary" && stagedBatch && (
        <Card className="p-6 border-border bg-surface space-y-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-success/10 text-success flex items-center justify-center">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary">CSV Import Completed</h2>
              <p className="text-xs text-text-secondary">
                Batch <strong>{stagedBatch.fileName}</strong> processed without overwriting existing records.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="p-4 border-success/30 bg-success/5">
              <span className="text-xs text-success font-medium block">Imported Contacts</span>
              <span className="text-2xl font-bold text-success tabular-nums">
                {stagedBatch.importedCount}
              </span>
            </Card>
            <Card className="p-4 border-warning/30 bg-warning/5">
              <span className="text-xs text-warning font-medium block">Duplicates Skipped</span>
              <span className="text-2xl font-bold text-text-primary tabular-nums">
                {stagedBatch.skippedDuplicateCount}
              </span>
            </Card>
            <Card className="p-4 border-danger/30 bg-danger/5">
              <span className="text-xs text-danger font-medium block">Validation / Row Errors</span>
              <span className="text-2xl font-bold text-danger tabular-nums">
                {stagedBatch.errorCount}
              </span>
            </Card>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t">
            <Button type="button" variant="outline" onClick={handleDownloadResultReport} className="gap-1.5">
              <Download className="h-4 w-4" />
              Download Summary & Error CSV
            </Button>
            <Link href="/app/contacts">
              <Button type="button" className="gap-1.5">
                <Users className="h-4 w-4" />
                View Contacts Directory
              </Button>
            </Link>
            <Button type="button" variant="ghost" onClick={resetWizard} className="gap-1.5">
              <RefreshCw className="h-4 w-4" />
              Start Another Import
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
