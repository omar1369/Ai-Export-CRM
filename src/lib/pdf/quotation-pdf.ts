import { AlternativeTotalsSummary } from "@/lib/pricing/quotation-math";

/**
 * Customer-facing Quotation PDF payload.
 * Intentionally omits ALL internal cost, COGS, markup, and margin properties so
 * sensitive cost fields can NEVER enter customer PDF output.
 */
export interface CustomerQuotationPdfPayload {
  quoteNumber: string;
  version: number;
  statusLabel: string;
  currencyCode: string;
  validityDate: string | null;
  incoterm: string;
  namedPlace: string | null;
  paymentTerms: string | null;
  confirmedDispatchTiming: string | null;
  exclusions: string | null;
  buyerName: string;
  companyName: string | null;
  sellerHeader: {
    legalName: string;
    taxId?: string | null;
    address?: string | null;
    bankDetails?: string | null;
  };
  alternatives: Array<{
    label: string;
    notes: string | null;
    lines: Array<{
      skuCode: string | null;
      productName: string;
      packagingFormat: string | null;
      packSize: string | null;
      certifications: string | null;
      quantity: number;
      unit: string;
      unitPrice: number;
      discountPct: number;
      taxPct: number;
      lineTotal: number;
    }>;
    charges: Array<{
      label: string;
      handlingStatus: string;
      amount: number;
    }>;
    totals: Omit<AlternativeTotalsSummary, "internalMargin">;
  }>;
}

function sanitizePdfText(raw: string): string {
  return raw
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLine(text: string, maxLen = 92): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return [clean];
  const out: string[] = [];
  let remaining = clean;
  while (remaining.length > maxLen) {
    let idx = remaining.lastIndexOf(" ", maxLen);
    if (idx <= 0) idx = maxLen;
    out.push(remaining.slice(0, idx).trim());
    remaining = remaining.slice(idx).trim();
  }
  if (remaining) out.push(remaining);
  return out;
}

/**
 * Generates a valid, self-contained PDF 1.4 binary buffer for formal buyer quotations.
 */
export function generateQuotationPdfBuffer(doc: CustomerQuotationPdfPayload): Buffer {
  interface StyledLine {
    text: string;
    bold?: boolean;
    size?: number;
  }

  const lines: StyledLine[] = [];
  const pushText = (text: string, bold = false, size = 9) => {
    for (const part of wrapLine(text, size >= 12 ? 70 : 94)) {
      lines.push({ text: part, bold, size });
    }
  };

  pushText(doc.sellerHeader.legalName.toUpperCase(), true, 14);
  if (doc.sellerHeader.address) pushText(doc.sellerHeader.address, false, 9);
  if (doc.sellerHeader.taxId) pushText(`Tax / Exporter Reg ID: ${doc.sellerHeader.taxId}`, false, 9);
  lines.push({ text: "--------------------------------------------------------------------------------------------" });

  pushText(
    `FORMAL COMMERCIAL QUOTATION  |  ${doc.quoteNumber} (Version v${doc.version})  |  Status: ${doc.statusLabel.toUpperCase()}`,
    true,
    11
  );
  pushText(
    `Prepared For: ${doc.buyerName}${doc.companyName ? ` (${doc.companyName})` : ""}`,
    false,
    9
  );
  pushText(
    `Currency: ${doc.currencyCode}   |   Incoterm: ${doc.incoterm}${
      doc.namedPlace ? ` ${doc.namedPlace}` : ""
    }   |   Valid Until: ${doc.validityDate || "To be confirmed"}`,
    false,
    9
  );
  if (doc.paymentTerms) pushText(`Payment Terms: ${doc.paymentTerms}`, false, 9);
  if (doc.confirmedDispatchTiming) {
    pushText(`Confirmed Dispatch Timing: ${doc.confirmedDispatchTiming}`, false, 9);
  }
  lines.push({ text: "" });

  for (const alt of doc.alternatives) {
    pushText(`=== ${alt.label} ===`, true, 11);
    if (alt.notes) pushText(`Notes: ${alt.notes}`, false, 9);

    for (const item of alt.lines) {
      const specParts = [item.skuCode, item.packagingFormat, item.packSize, item.certifications]
        .filter(Boolean)
        .join(" | ");
      pushText(
        `- ${item.productName}${specParts ? ` [${specParts}]` : ""}`,
        true,
        9
      );
      pushText(
        `  Qty: ${item.quantity} ${item.unit}  x  ${doc.currencyCode} ${item.unitPrice.toFixed(
          2
        )}  |  Disc: ${item.discountPct}%  |  Tax: ${item.taxPct}%  |  Line Total: ${
          doc.currencyCode
        } ${item.lineTotal.toFixed(2)}`,
        false,
        9
      );
    }

    if (alt.charges.length > 0) {
      pushText("Trade & Logistics Charges:", true, 9);
      for (const ch of alt.charges) {
        const amtText =
          ch.handlingStatus === "separate"
            ? `${doc.currencyCode} ${ch.amount.toFixed(2)}`
            : ch.handlingStatus.replace(/_/g, " ").toUpperCase();
        pushText(`  * ${ch.label}: ${amtText} (${ch.handlingStatus.replace(/_/g, " ")})`, false, 9);
      }
    }

    pushText(
      `Subtotal (Gross): ${doc.currencyCode} ${alt.totals.subtotalGross.toFixed(
        2
      )}  |  Discounts: -${doc.currencyCode} ${alt.totals.totalDiscounts.toFixed(
        2
      )}  |  Taxes: ${doc.currencyCode} ${alt.totals.totalTaxes.toFixed(2)}`,
      false,
      9
    );
    pushText(
      `TOTAL OFFER (${alt.label}): ${doc.currencyCode} ${alt.totals.grandTotal.toFixed(2)}`,
      true,
      10
    );
    lines.push({ text: "" });
  }

  if (doc.exclusions) {
    pushText(`Exclusions & Notes: ${doc.exclusions}`, false, 9);
  }
  if (doc.sellerHeader.bankDetails) {
    pushText(`Approved Remittance Bank Details: ${doc.sellerHeader.bankDetails}`, false, 8);
  }

  // Paginate across A4 pages (792pt height, ~46 lines per page)
  const pagesLines: StyledLine[][] = [];
  const perPage = 44;
  for (let i = 0; i < lines.length; i += perPage) {
    pagesLines.push(lines.slice(i, i + perPage));
  }
  if (pagesLines.length === 0) pagesLines.push([{ text: "Empty Quotation" }]);

  // Build PDF objects: 1=Catalog, 2=Pages, 3=FontRegular, 4=FontBold, then pairs of (PageObj, ContentObj)
  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const pageObjectIds: number[] = [];
  let nextObjId = 5;
  const pageObjects: string[] = [];

  for (const pageLines of pagesLines) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjectIds.push(pageId);

    const streamOps: string[] = ["BT", "/F1 9 Tf", "45 755 Td", "14 TL"];
    for (const l of pageLines) {
      const font = l.bold ? "/F2" : "/F1";
      const size = l.size || 9;
      streamOps.push(`${font} ${size} Tf`);
      streamOps.push(`(${sanitizePdfText(l.text)}) Tj T*`);
    }
    streamOps.push("ET");
    const streamBody = streamOps.join("\n");

    pageObjects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    pageObjects.push(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(streamBody, "ascii")} >>\nstream\n${streamBody}\nendstream\nendobj\n`
    );
  }

  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>\nendobj\n`
  );
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  );
  objects.push(
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n"
  );
  objects.push(...pageObjects);

  let pdfStr = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdfStr, "ascii"));
    pdfStr += obj;
  }

  const xrefOffset = Buffer.byteLength(pdfStr, "ascii");
  pdfStr += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdfStr += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdfStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdfStr, "ascii");
}
