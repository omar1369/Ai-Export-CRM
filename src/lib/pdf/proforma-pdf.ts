/**
 * Customer-facing Proforma Invoice PDF payload.
 * Intentionally omits ALL internal cost, COGS, markup, and margin fields.
 */
export interface ProformaInvoicePayload {
  proformaNumber: string;
  orderNumber: string;
  customerPoRef: string | null;
  issueDate: string;
  currencyCode: string;
  incoterm: string;
  namedPlace: string | null;
  paymentTerms: string | null;
  confirmedProductionDate: string | null;
  confirmedDispatchDate: string | null;
  buyerName: string;
  companyName: string | null;
  sellerHeader: {
    legalName: string;
    taxId?: string | null;
    address?: string | null;
    bankDetails?: string | null;
  };
  lines: Array<{
    skuCode: string | null;
    productName: string;
    packagingFormat: string | null;
    packSize: string | null;
    orderedQty: number;
    unit: string;
    unitPrice: number;
    discountPct: number;
    taxPct: number;
    lineTotal: number;
  }>;
  totalAmount: number;
  paymentSchedule: Array<{
    label: string;
    triggerLabel: string;
    dueDate: string | null;
    expectedAmount: number;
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
 * Generates a self-contained %PDF-1.4 English Proforma Invoice binary buffer.
 * For Arabic / Bilingual RTL output, use `/app/orders/[id]/proforma/print`.
 */
export function generateProformaInvoicePdfBuffer(doc: ProformaInvoicePayload): Buffer {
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

  pushText(`PROFORMA INVOICE  |  ${doc.proformaNumber}`, true, 12);
  pushText(
    `Order Ref: ${doc.orderNumber}${doc.customerPoRef ? `  |  Buyer PO: ${doc.customerPoRef}` : ""}  |  Date: ${doc.issueDate}`,
    false,
    9
  );
  pushText(
    `Bill To: ${doc.companyName || doc.buyerName}${doc.companyName ? ` (${doc.buyerName})` : ""}`,
    false,
    9
  );
  pushText(
    `Currency: ${doc.currencyCode}  |  Incoterm: ${doc.incoterm}${doc.namedPlace ? ` ${doc.namedPlace}` : ""}`,
    false,
    9
  );
  if (doc.confirmedProductionDate || doc.confirmedDispatchDate) {
    pushText(
      `Production Target: ${doc.confirmedProductionDate || "TBD"}  |  Dispatch Target: ${doc.confirmedDispatchDate || "TBD"}`,
      false,
      9
    );
  }
  if (doc.paymentTerms) pushText(`Payment Terms: ${doc.paymentTerms}`, false, 9);
  lines.push({ text: "" });

  pushText("=== ORDER LINE ITEMS ===", true, 10);
  for (const item of doc.lines) {
    const specParts = [item.skuCode, item.packagingFormat, item.packSize].filter(Boolean).join(" | ");
    pushText(`- ${item.productName}${specParts ? ` [${specParts}]` : ""}`, true, 9);
    pushText(
      `  Qty: ${item.orderedQty} ${item.unit}  x  ${doc.currencyCode} ${item.unitPrice.toFixed(2)}  |  Disc: ${item.discountPct}%  |  Tax: ${item.taxPct}%  |  Total: ${doc.currencyCode} ${item.lineTotal.toFixed(2)}`,
      false,
      9
    );
  }

  lines.push({ text: "" });
  pushText(`TOTAL PROFORMA AMOUNT: ${doc.currencyCode} ${doc.totalAmount.toFixed(2)}`, true, 11);

  if (doc.paymentSchedule.length > 0) {
    lines.push({ text: "" });
    pushText("=== PAYMENT SCHEDULE ===", true, 10);
    for (const p of doc.paymentSchedule) {
      pushText(
        `  * ${p.label} (${p.triggerLabel}): ${doc.currencyCode} ${p.expectedAmount.toFixed(2)}${p.dueDate ? `  |  Due: ${p.dueDate}` : ""}`,
        false,
        9
      );
    }
  }

  if (doc.sellerHeader.bankDetails) {
    lines.push({ text: "" });
    pushText(`Approved Bank Details: ${doc.sellerHeader.bankDetails}`, false, 8);
  }

  lines.push({ text: "" });
  pushText("This Proforma Invoice is a preliminary commercial offer for payment & import permit arrangements.", false, 8);

  const perPage = 44;
  const pagesLines: StyledLine[][] = [];
  for (let i = 0; i < lines.length; i += perPage) {
    pagesLines.push(lines.slice(i, i + perPage));
  }
  if (pagesLines.length === 0) pagesLines.push([{ text: "Empty Proforma Invoice" }]);

  const objects: string[] = ["1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"];
  const pageObjectIds: number[] = [];
  let nextObjId = 5;
  const pageObjects: string[] = [];

  for (const pageLines of pagesLines) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjectIds.push(pageId);

    const streamOps: string[] = ["BT", "/F1 9 Tf", "45 755 Td", "14 TL"];
    for (const l of pageLines) {
      streamOps.push(`${l.bold ? "/F2" : "/F1"} ${l.size || 9} Tf`);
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
  objects.push("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
  objects.push("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");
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
