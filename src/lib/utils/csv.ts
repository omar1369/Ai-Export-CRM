import { CrmImportField } from "@/lib/validation/imports";

export interface ParsedCsvResult {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Pure RFC 4180 CSV parser supporting UTF-8 BOM, quoted fields, embedded commas,
 * escaped double quotes (""), and CRLF/LF newlines.
 */
export function parseCsvText(rawText: string): ParsedCsvResult {
  const text = rawText.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        records.push(currentRow);
      }
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    records.push(currentRow);
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = records[0].map((h, idx) => (h.trim() ? h.trim() : `Column ${idx + 1}`));
  const seenHeaders = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seenHeaders.get(h) || 0;
    seenHeaders.set(h, count + 1);
    return count === 0 ? h : `${h} (${count + 1})`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < records.length; r++) {
    const rec = records[r];
    if (!rec.some((cell) => cell.length > 0)) continue;
    const rowObj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      rowObj[headers[c]] = rec[c] ?? "";
    }
    rows.push(rowObj);
  }

  return { headers, rows };
}

/**
 * Suggests initial CRM field mappings from CSV column names.
 */
export function guessColumnMapping(headers: string[]): Partial<Record<CrmImportField, string | null>> {
  const normalized = headers.map((h) => ({
    raw: h,
    norm: h.toLowerCase().replace(/[^a-z0-9]/g, ""),
  }));

  const pick = (patterns: RegExp[]): string | null => {
    for (const pattern of patterns) {
      const found = normalized.find((h) => pattern.test(h.norm));
      if (found) return found.raw;
    }
    return null;
  };

  return {
    full_name: pick([/^fullname$/, /^contactname$/, /^name$/, /^buyername$/, /^person$/]),
    company_name: pick([/^companyname$/, /^company$/, /^organization$/, /^account$/, /^importer$/]),
    job_title: pick([/^jobtitle$/, /^title$/, /^role$/, /^position$/]),
    email: pick([/^email$/, /^workemail$/, /^emailaddress$/, /^mail$/]),
    phone: pick([/^phone$/, /^mobile$/, /^whatsapp$/, /^tel$/, /^phonenumber$/]),
    country_code: pick([/^countrycode$/, /^country$/, /^iso$/]),
    city: pick([/^city$/, /^port$/, /^location$/]),
    website: pick([/^website$/, /^web$/, /^url$/, /^domain$/]),
    lead_source: pick([/^leadsource$/, /^source$/]),
    notes: pick([/^notes$/, /^comment$/, /^comments$/, /^remarks$/]),
  };
}

/**
 * Escapes and serializes tabular rows into downloadable CSV text.
 */
export function buildCsvReport(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const escapeCell = (val: string | number | null | undefined): string => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  return [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\r\n");
}
