import { createClient } from "@/lib/supabase/server";
import { Role } from "@/lib/auth/authorization";
import {
  CrmImportField,
  ImportResolutionAction,
  StageImportBatchInput,
} from "@/lib/validation/imports";

export interface DuplicateMatchSummary {
  matchedContactId?: string | null;
  matchedContactName?: string | null;
  matchedContactEmail?: string | null;
  matchedContactPhone?: string | null;
  matchedCompanyId?: string | null;
  matchedCompanyName?: string | null;
  reason: string;
}

export interface StagedImportRow {
  id: string;
  batchId: string;
  rowNumber: number;
  rawData: Record<string, string>;
  mappedData: Partial<Record<CrmImportField, string | null>>;
  validationErrors: string[];
  duplicateMatchInfo: DuplicateMatchSummary | null;
  resolutionAction: ImportResolutionAction | "pending";
  outcome: "pending" | "imported" | "skipped_duplicate" | "error";
  createdCompanyId: string | null;
  createdContactId: string | null;
  errorMessage: string | null;
}

export interface ImportBatchSummary {
  id: string;
  organizationId: string;
  fileName: string;
  status: "staging" | "validated" | "completed" | "failed";
  totalRows: number;
  importedCount: number;
  skippedDuplicateCount: number;
  errorCount: number;
  completedAt: string | null;
  createdAt: string;
}

export interface ImportBatchDetail extends ImportBatchSummary {
  columnMapping: Record<string, string | null>;
  rows: StagedImportRow[];
}

const VALID_LEAD_SOURCES = new Set([
  "exhibition",
  "referral",
  "outbound",
  "website",
  "direct_meeting",
  "other",
]);

function normalizePhone(phone?: string | null): string {
  return (phone || "").replace(/[^\d+]/g, "");
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Pure row validator & duplicate evaluator usable both server-side and in unit tests.
 */
export function evaluateMappedImportRows(params: {
  rows: Record<string, string>[];
  columnMapping: Record<string, string | null>;
  existingContacts: Array<{
    id: string;
    full_name: string;
    email?: string | null;
    phone?: string | null;
    external_company_id?: string | null;
  }>;
  existingCompanies: Array<{ id: string; name: string }>;
}) {
  const emailMap = new Map<string, { id: string; full_name: string; email?: string | null }>();
  const phoneMap = new Map<string, { id: string; full_name: string; phone?: string | null }>();
  const nameMap = new Map<string, { id: string; full_name: string }>();
  const companyMap = new Map<string, { id: string; name: string }>();

  for (const c of params.existingContacts) {
    if (c.email) emailMap.set(c.email.trim().toLowerCase(), c);
    const normPhone = normalizePhone(c.phone);
    if (normPhone.length >= 6) phoneMap.set(normPhone, c);
    if (c.full_name) nameMap.set(c.full_name.trim().toLowerCase(), c);
  }
  for (const comp of params.existingCompanies) {
    if (comp.name) companyMap.set(comp.name.trim().toLowerCase(), comp);
  }

  const seenEmailsInBatch = new Set<string>();
  const seenPhonesInBatch = new Set<string>();

  return params.rows.map((rawRow, idx) => {
    const getMapped = (field: CrmImportField): string | null => {
      const header = params.columnMapping[field];
      if (!header) return null;
      const val = rawRow[header];
      return val && val.trim() ? val.trim() : null;
    };

    const fullName = getMapped("full_name");
    const companyName = getMapped("company_name");
    const email = getMapped("email")?.toLowerCase() || null;
    const phone = getMapped("phone");
    const countryRaw = getMapped("country_code");
    const countryCode = countryRaw ? countryRaw.trim().toUpperCase() : null;
    const rawSource = getMapped("lead_source")?.toLowerCase() || "outbound";
    const leadSource = VALID_LEAD_SOURCES.has(rawSource) ? rawSource : "outbound";

    const mappedData: Partial<Record<CrmImportField, string | null>> = {
      full_name: fullName,
      company_name: companyName,
      job_title: getMapped("job_title"),
      email,
      phone,
      country_code: countryCode,
      city: getMapped("city"),
      website: getMapped("website"),
      lead_source: leadSource,
      notes: getMapped("notes"),
    };

    const validationErrors: string[] = [];
    if (!fullName) {
      validationErrors.push("Contact Full Name is required.");
    }
    if (email && !isValidEmail(email)) {
      validationErrors.push(`Invalid email format: "${email}"`);
    }
    if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
      validationErrors.push(`Country code must be 2 ISO letters (got "${countryRaw}").`);
    }

    let duplicateMatchInfo: DuplicateMatchSummary | null = null;
    const matchedCompany = companyName ? companyMap.get(companyName.toLowerCase()) : undefined;
    const matchedByEmail = email ? emailMap.get(email) : undefined;
    const normPhone = normalizePhone(phone);
    const matchedByPhone = normPhone.length >= 6 ? phoneMap.get(normPhone) : undefined;
    const matchedByName = fullName ? nameMap.get(fullName.toLowerCase()) : undefined;

    if (matchedByEmail) {
      duplicateMatchInfo = {
        matchedContactId: matchedByEmail.id,
        matchedContactName: matchedByEmail.full_name,
        matchedContactEmail: matchedByEmail.email || email,
        matchedCompanyId: matchedCompany?.id || null,
        matchedCompanyName: matchedCompany?.name || null,
        reason: `Matches existing contact by email (${matchedByEmail.email})`,
      };
    } else if (matchedByPhone) {
      duplicateMatchInfo = {
        matchedContactId: matchedByPhone.id,
        matchedContactName: matchedByPhone.full_name,
        matchedContactPhone: matchedByPhone.phone || phone,
        matchedCompanyId: matchedCompany?.id || null,
        matchedCompanyName: matchedCompany?.name || null,
        reason: `Matches existing contact by phone (${matchedByPhone.phone})`,
      };
    } else if (email && seenEmailsInBatch.has(email)) {
      duplicateMatchInfo = {
        matchedCompanyId: matchedCompany?.id || null,
        matchedCompanyName: matchedCompany?.name || null,
        reason: `Duplicate email appears earlier in this CSV (${email})`,
      };
    } else if (normPhone.length >= 6 && seenPhonesInBatch.has(normPhone)) {
      duplicateMatchInfo = {
        matchedCompanyId: matchedCompany?.id || null,
        matchedCompanyName: matchedCompany?.name || null,
        reason: `Duplicate phone number appears earlier in this CSV (${phone})`,
      };
    } else if (matchedCompany && matchedByName) {
      duplicateMatchInfo = {
        matchedContactId: matchedByName.id,
        matchedContactName: matchedByName.full_name,
        matchedCompanyId: matchedCompany.id,
        matchedCompanyName: matchedCompany.name,
        reason: `Matches existing contact "${matchedByName.full_name}" & company "${matchedCompany.name}"`,
      };
    } else if (matchedCompany) {
      duplicateMatchInfo = {
        matchedCompanyId: matchedCompany.id,
        matchedCompanyName: matchedCompany.name,
        reason: `Company "${matchedCompany.name}" already exists in workspace`,
      };
    }

    if (email) seenEmailsInBatch.add(email);
    if (normPhone.length >= 6) seenPhonesInBatch.add(normPhone);

    // Default safe non-destructive action:
    // - Validation error -> skip
    // - Existing contact match -> skip (never silent overwrite!)
    // - Existing company match only -> link_existing_company
    // - Clean -> create_new
    let resolutionAction: ImportResolutionAction = "create_new";
    if (validationErrors.length > 0) {
      resolutionAction = "skip";
    } else if (
      duplicateMatchInfo &&
      (duplicateMatchInfo.matchedContactId || duplicateMatchInfo.reason.includes("earlier in this CSV"))
    ) {
      resolutionAction = "skip";
    } else if (duplicateMatchInfo?.matchedCompanyId) {
      resolutionAction = "link_existing_company";
    }

    return {
      rowNumber: idx + 1,
      rawData: rawRow,
      mappedData,
      validationErrors,
      duplicateMatchInfo,
      resolutionAction,
    };
  });
}

export async function listImportBatches(orgId: string): Promise<ImportBatchSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("import_batches")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(`Failed to list import batches: ${error.message}`);
  }

  return ((data || []) as unknown as Array<Record<string, unknown>>).map((b) => ({
    id: String(b.id),
    organizationId: String(b.organization_id),
    fileName: String(b.file_name),
    status: b.status as ImportBatchSummary["status"],
    totalRows: Number(b.total_rows) || 0,
    importedCount: Number(b.imported_count) || 0,
    skippedDuplicateCount: Number(b.skipped_duplicate_count) || 0,
    errorCount: Number(b.error_count) || 0,
    completedAt: b.completed_at ? String(b.completed_at) : null,
    createdAt: String(b.created_at),
  }));
}

export async function getImportBatchDetail(
  orgId: string,
  batchId: string
): Promise<ImportBatchDetail> {
  const supabase = await createClient();
  const { data: batch, error } = await supabase
    .from("import_batches")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", batchId)
    .single();

  if (error || !batch) {
    throw new Error("Import batch not found or inaccessible.");
  }

  const { data: rowsData } = await supabase
    .from("import_rows")
    .select("*")
    .eq("organization_id", orgId)
    .eq("batch_id", batchId)
    .order("row_number", { ascending: true });

  const b = batch as unknown as Record<string, unknown>;
  const rows: StagedImportRow[] = ((rowsData || []) as unknown as Array<Record<string, unknown>>).map(
    (r) => ({
      id: String(r.id),
      batchId: String(r.batch_id),
      rowNumber: Number(r.row_number),
      rawData: (r.raw_data as Record<string, string>) || {},
      mappedData: (r.mapped_data as Partial<Record<CrmImportField, string | null>>) || {},
      validationErrors: Array.isArray(r.validation_errors) ? (r.validation_errors as string[]) : [],
      duplicateMatchInfo: (r.duplicate_match_info as DuplicateMatchSummary | null) || null,
      resolutionAction: (r.resolution_action as StagedImportRow["resolutionAction"]) || "pending",
      outcome: (r.outcome as StagedImportRow["outcome"]) || "pending",
      createdCompanyId: r.created_company_id ? String(r.created_company_id) : null,
      createdContactId: r.created_contact_id ? String(r.created_contact_id) : null,
      errorMessage: r.error_message ? String(r.error_message) : null,
    })
  );

  return {
    id: String(b.id),
    organizationId: String(b.organization_id),
    fileName: String(b.file_name),
    status: b.status as ImportBatchSummary["status"],
    columnMapping: (b.column_mapping as Record<string, string | null>) || {},
    totalRows: Number(b.total_rows) || 0,
    importedCount: Number(b.imported_count) || 0,
    skippedDuplicateCount: Number(b.skipped_duplicate_count) || 0,
    errorCount: Number(b.error_count) || 0,
    completedAt: b.completed_at ? String(b.completed_at) : null,
    createdAt: String(b.created_at),
    rows,
  };
}

export async function stageAndValidateImportBatch(
  orgId: string,
  userId: string,
  input: StageImportBatchInput
): Promise<ImportBatchDetail> {
  const supabase = await createClient();

  const [{ data: existingContacts }, { data: existingCompanies }] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, full_name, email, phone, external_company_id")
      .eq("organization_id", orgId)
      .is("archived_at", null),
    supabase
      .from("external_companies")
      .select("id, name")
      .eq("organization_id", orgId)
      .is("archived_at", null),
  ]);

  const evaluated = evaluateMappedImportRows({
    rows: input.rows,
    columnMapping: input.column_mapping || {},
    existingContacts: (existingContacts || []) as Array<{
      id: string;
      full_name: string;
      email?: string | null;
      phone?: string | null;
      external_company_id?: string | null;
    }>,
    existingCompanies: (existingCompanies || []) as Array<{ id: string; name: string }>,
  });

  const { data: batch, error: batchError } = await supabase
    .from("import_batches")
    .insert({
      organization_id: orgId,
      created_by: userId,
      file_name: input.file_name.trim(),
      status: "validated",
      column_mapping: input.column_mapping || {},
      total_rows: evaluated.length,
    })
    .select("id")
    .single();

  if (batchError || !batch) {
    throw new Error(`Failed to stage import batch: ${batchError?.message || "Unknown error"}`);
  }

  const rowInserts = evaluated.map((ev) => ({
    organization_id: orgId,
    batch_id: batch.id,
    row_number: ev.rowNumber,
    raw_data: ev.rawData,
    mapped_data: ev.mappedData,
    validation_errors: ev.validationErrors,
    duplicate_match_info: ev.duplicateMatchInfo,
    resolution_action: ev.resolutionAction,
    outcome: "pending",
  }));

  const { error: rowsError } = await supabase.from("import_rows").insert(rowInserts);
  if (rowsError) {
    throw new Error(`Failed to stage import rows: ${rowsError.message}`);
  }

  return getImportBatchDetail(orgId, batch.id);
}

/**
 * Commits a validated CSV import batch after explicit human duplicate resolutions.
 * Uses chunked bulk inserts & parallel updates (safe below serverless timeouts for 1,000 rows).
 * NEVER silently overwrites existing companies or contacts.
 */
export async function commitImportBatch(
  orgId: string,
  userId: string,
  _callerRole: Role,
  batchId: string,
  resolutions: Record<string, ImportResolutionAction>
): Promise<ImportBatchDetail> {
  const detail = await getImportBatchDetail(orgId, batchId);
  if (detail.status === "completed") {
    return detail;
  }

  const supabase = await createClient();
  const CHUNK_SIZE = 50;
  const UPDATE_CONCURRENCY = 10;

  let importedCount = 0;
  let skippedDuplicateCount = 0;
  let errorCount = 0;

  interface PlannedRow {
    row: StagedImportRow;
    chosenAction: ImportResolutionAction;
    companyName: string;
    companyKey: string;
  }

  const validationErrorRows: StagedImportRow[] = [];
  const skipRows: StagedImportRow[] = [];
  const plannedImportRows: PlannedRow[] = [];

  for (const row of detail.rows) {
    if (row.validationErrors.length > 0) {
      validationErrorRows.push(row);
      continue;
    }

    const chosenAction: ImportResolutionAction =
      resolutions[row.id] ||
      (row.resolutionAction === "pending" ? "create_new" : row.resolutionAction);

    if (chosenAction === "skip") {
      skipRows.push(row);
      continue;
    }

    const companyName = row.mappedData.company_name?.trim() || "";
    plannedImportRows.push({
      row,
      chosenAction,
      companyName,
      companyKey: companyName.toLowerCase(),
    });
  }

  // Helper to run row updates in bounded parallel chunks
  const runChunkedUpdates = async <T>(
    items: T[],
    fn: (item: T) => Promise<void>
  ) => {
    for (let i = 0; i < items.length; i += UPDATE_CONCURRENCY) {
      await Promise.all(items.slice(i, i + UPDATE_CONCURRENCY).map(fn));
    }
  };

  // 1. Mark validation errors & skipped duplicates in bounded parallel chunks
  await runChunkedUpdates(validationErrorRows, async (row) => {
    errorCount++;
    await supabase
      .from("import_rows")
      .update({
        outcome: "error",
        error_message: row.validationErrors.join(" "),
      })
      .eq("organization_id", orgId)
      .eq("id", row.id);
  });

  await runChunkedUpdates(skipRows, async (row) => {
    skippedDuplicateCount++;
    await supabase
      .from("import_rows")
      .update({
        resolution_action: "skip",
        outcome: "skipped_duplicate",
      })
      .eq("organization_id", orgId)
      .eq("id", row.id);
  });

  // 2. Bulk-create unique new companies (for non-linked, non-separate rows)
  const batchCompanyCache = new Map<string, string>();
  const uniqueCompaniesToInsert: Array<{
    companyKey: string;
    payload: Record<string, unknown>;
  }> = [];
  const seenNewCompanyKeys = new Set<string>();

  for (const plan of plannedImportRows) {
    if (!plan.companyName) continue;
    if (
      plan.chosenAction === "link_existing_company" &&
      plan.row.duplicateMatchInfo?.matchedCompanyId
    ) {
      continue;
    }
    if (plan.chosenAction === "create_separate") continue;
    if (seenNewCompanyKeys.has(plan.companyKey)) continue;
    seenNewCompanyKeys.add(plan.companyKey);
    uniqueCompaniesToInsert.push({
      companyKey: plan.companyKey,
      payload: {
        organization_id: orgId,
        name: plan.companyName,
        country_code: plan.row.mappedData.country_code || null,
        city: plan.row.mappedData.city || null,
        website: plan.row.mappedData.website || null,
      },
    });
  }

  for (let i = 0; i < uniqueCompaniesToInsert.length; i += CHUNK_SIZE) {
    const slice = uniqueCompaniesToInsert.slice(i, i + CHUNK_SIZE);
    const { data: createdCompanies, error: compErr } = await supabase
      .from("external_companies")
      .insert(slice.map((s) => s.payload))
      .select("id, name");

    if (!compErr && Array.isArray(createdCompanies)) {
      createdCompanies.forEach((comp, idx) => {
        const key =
          (comp as { name?: string }).name?.trim().toLowerCase() ||
          slice[idx]?.companyKey;
        if (key && (comp as { id?: string }).id) {
          batchCompanyCache.set(key, String((comp as { id: string }).id));
        }
      });
    } else {
      // Fallback per-company insert so a single bad row never drops the whole chunk
      for (const item of slice) {
        const { data: singleComp } = await supabase
          .from("external_companies")
          .insert(item.payload)
          .select("id")
          .single();
        if (singleComp?.id) {
          batchCompanyCache.set(item.companyKey, String(singleComp.id));
        }
      }
    }
  }

  // Handle explicit 'create_separate' companies individually so they never collide with cache
  const separateCompanyIdByRow = new Map<string, string>();
  const separateCompanyErrorByRow = new Map<string, string>();
  const separatePlans = plannedImportRows.filter(
    (p) => p.companyName && p.chosenAction === "create_separate"
  );
  await runChunkedUpdates(separatePlans, async (plan) => {
    const { data: createdCompany, error: compErr } = await supabase
      .from("external_companies")
      .insert({
        organization_id: orgId,
        name: plan.companyName,
        country_code: plan.row.mappedData.country_code || null,
        city: plan.row.mappedData.city || null,
        website: plan.row.mappedData.website || null,
      })
      .select("id")
      .single();
    if (compErr || !createdCompany) {
      separateCompanyErrorByRow.set(
        plan.row.id,
        compErr?.message || "Failed to create company"
      );
    } else {
      separateCompanyIdByRow.set(plan.row.id, String(createdCompany.id));
    }
  });

  // 3. Prepare & bulk-insert contacts in chunks of CHUNK_SIZE
  const preparedContacts: Array<{
    plan: PlannedRow;
    companyId: string | null;
    payload: Record<string, unknown>;
  }> = [];

  const rowErrorUpdates: Array<{ rowId: string; chosenAction: ImportResolutionAction; msg: string }> = [];

  for (const plan of plannedImportRows) {
    const sepErr = separateCompanyErrorByRow.get(plan.row.id);
    if (sepErr) {
      rowErrorUpdates.push({ rowId: plan.row.id, chosenAction: plan.chosenAction, msg: sepErr });
      continue;
    }

    let companyId: string | null = null;
    if (plan.companyName) {
      if (
        plan.chosenAction === "link_existing_company" &&
        plan.row.duplicateMatchInfo?.matchedCompanyId
      ) {
        companyId = plan.row.duplicateMatchInfo.matchedCompanyId;
      } else if (plan.chosenAction === "create_separate") {
        companyId = separateCompanyIdByRow.get(plan.row.id) || null;
      } else {
        companyId = batchCompanyCache.get(plan.companyKey) || null;
      }
    }

    const m = plan.row.mappedData;
    const leadSource =
      m.lead_source && VALID_LEAD_SOURCES.has(m.lead_source) ? m.lead_source : "outbound";

    preparedContacts.push({
      plan,
      companyId,
      payload: {
        organization_id: orgId,
        external_company_id: companyId,
        assigned_to: userId,
        full_name: m.full_name?.trim() || "Imported Contact",
        job_title: m.job_title || null,
        email: m.email || null,
        phone: m.phone || null,
        website: m.website || null,
        country_code: m.country_code || null,
        city: m.city || null,
        lead_source: leadSource,
        status: "new",
        notes: m.notes || null,
        created_by: userId,
      },
    });
  }

  const rowSuccessUpdates: Array<{
    rowId: string;
    chosenAction: ImportResolutionAction;
    companyId: string | null;
    contactId: string;
  }> = [];

  for (let i = 0; i < preparedContacts.length; i += CHUNK_SIZE) {
    const slice = preparedContacts.slice(i, i + CHUNK_SIZE);
    const { data: createdContacts, error: batchErr } = await supabase
      .from("contacts")
      .insert(slice.map((s) => s.payload))
      .select("id");

    if (!batchErr && Array.isArray(createdContacts) && createdContacts.length === slice.length) {
      createdContacts.forEach((contact, idx) => {
        rowSuccessUpdates.push({
          rowId: slice[idx].plan.row.id,
          chosenAction: slice[idx].plan.chosenAction,
          companyId: slice[idx].companyId,
          contactId: String((contact as { id: string }).id),
        });
      });
    } else {
      // Fallback per-row contact insert so valid rows succeed even if one row errors
      for (const item of slice) {
        const { data: singleContact, error: contactErr } = await supabase
          .from("contacts")
          .insert(item.payload)
          .select("id")
          .single();
        if (contactErr || !singleContact) {
          rowErrorUpdates.push({
            rowId: item.plan.row.id,
            chosenAction: item.plan.chosenAction,
            msg: contactErr?.message || "Failed to create contact",
          });
        } else {
          rowSuccessUpdates.push({
            rowId: item.plan.row.id,
            chosenAction: item.plan.chosenAction,
            companyId: item.companyId,
            contactId: String(singleContact.id),
          });
        }
      }
    }
  }

  // 4. Persist row outcomes in bounded parallel chunks
  await runChunkedUpdates(rowSuccessUpdates, async (u) => {
    importedCount++;
    await supabase
      .from("import_rows")
      .update({
        resolution_action: u.chosenAction,
        outcome: "imported",
        created_company_id: u.companyId,
        created_contact_id: u.contactId,
      })
      .eq("organization_id", orgId)
      .eq("id", u.rowId);
  });

  await runChunkedUpdates(rowErrorUpdates, async (u) => {
    errorCount++;
    await supabase
      .from("import_rows")
      .update({
        resolution_action: u.chosenAction,
        outcome: "error",
        error_message: u.msg,
      })
      .eq("organization_id", orgId)
      .eq("id", u.rowId);
  });

  const now = new Date().toISOString();
  await supabase
    .from("import_batches")
    .update({
      status: "completed",
      imported_count: importedCount,
      skipped_duplicate_count: skippedDuplicateCount,
      error_count: errorCount,
      completed_at: now,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", batchId);

  return getImportBatchDetail(orgId, batchId);
}
