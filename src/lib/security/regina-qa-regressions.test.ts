import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function readSrc(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

describe("Regina Simulation QA Regression Guards", () => {
  it("gates GET /api/payments and /app/payments behind canConfirmPayments", () => {
    const apiRoute = readSrc("src/app/api/payments/route.ts");
    const pageRoute = readSrc("src/app/app/payments/page.tsx");

    expect(apiRoute).toContain("canConfirmPayments(authContext.role, authContext.permissions)");
    expect(apiRoute).toContain("status: 403");
    expect(pageRoute).toContain("canConfirmPayments(authContext.role, authContext.permissions)");
    expect(pageRoute).toContain('redirect("/app")');
  });

  it("includes finance role in orders RLS UPDATE migration and surfaces update errors", () => {
    const mig = readSrc(
      "supabase/migrations/20261227000017_fix_finance_orders_update_rls.sql"
    );
    const paymentsSvc = readSrc("src/lib/services/payments.ts");

    expect(mig).toContain("ARRAY['admin', 'manager', 'finance']");
    expect(paymentsSvc).toContain("orderUpdateError");
    expect(paymentsSvc).toContain("Failed to synchronize order payment summary status");
  });

  it("uses low thinking_level and store: false on Gemini structured extraction calls", () => {
    const gemini = readSrc("src/lib/ai/gemini.ts");
    const matches = gemini.match(/thinking_level:\s*"low"/g) || [];
    const storeFalse = gemini.match(/store:\s*false/g) || [];

    expect(matches.length).toBeGreaterThanOrEqual(3);
    expect(storeFalse.length).toBeGreaterThanOrEqual(3);
  });

  it("aligns MEETING_NOTE_ORGANIZATION_SYSTEM_PROMPT evidence_citations keys with Zod schema", () => {
    const gemini = readSrc("src/lib/ai/gemini.ts");
    const schemas = readSrc("src/lib/ai/schemas.ts");

    expect(gemini).toContain('"claim": string');
    expect(gemini).toContain('"source_snippet": string');
    expect(schemas).toContain("claim: z.string()");
    expect(schemas).toContain("source_snippet:");
    expect(gemini).not.toContain('"source_quote": string');
  });

  it("does not silently swallow business card storage upload errors", () => {
    const capture = readSrc("src/lib/services/capture.ts");
    expect(capture).toContain("Failed to upload business card image to storage");
    expect(capture).toContain("Promise.all([cardPromise, meetingPromise])");
  });

  it("avoids duplicate AlertCircle child icon inside Alert danger banner on contact & auth forms", () => {
    for (const file of [
      "src/components/marketing/contact-form.tsx",
      "src/components/auth/accept-invite-action.tsx",
      "src/components/auth/forgot-password-form.tsx",
      "src/components/auth/reset-password-form.tsx",
    ]) {
      const content = readSrc(file);
      expect(content).not.toContain("<AlertCircle");
    }
    expect(readSrc("src/components/marketing/contact-form.tsx")).toContain(
      "Professional Desk (4–15 members)"
    );
  });

  it("enforces hard timeout, optional fast model, and margin-floor migration (Phase A)", () => {
    const gemini = readSrc("src/lib/ai/gemini.ts");
    const mig18 = readSrc(
      "supabase/migrations/20261227000018_margin_floor_and_settings.sql"
    );

    expect(gemini).toContain("withGeminiTimeout");
    expect(gemini).toContain("GEMINI_FAST_MODEL");
    expect(mig18).toContain("min_gross_margin_pct");
  });

  it("forces employee cost-stripping on bilingual quote print and proforma invoice routes (Phase B)", () => {
    const quotePrint = readSrc("src/app/app/quotations/[id]/print/page.tsx");
    const proformaApi = readSrc("src/app/api/orders/[id]/proforma/route.ts");
    const proformaPrint = readSrc("src/app/app/orders/[id]/proforma/print/page.tsx");
    const exportDocsSvc = readSrc("src/lib/services/export-documents.ts");

    expect(quotePrint).toContain('callerRole: "employee"');
    expect(proformaApi).toContain('callerRole: "employee"');
    expect(proformaPrint).toContain('callerRole: "employee"');
    expect(exportDocsSvc).toContain("Failed to upload export document to storage");
  });

  it("enforces store: false, timeout, and append-only transcript on voice capture (Phase C)", () => {
    const gemini = readSrc("src/lib/ai/gemini.ts");
    const captureFlow = readSrc("src/components/capture/capture-lead-flow.tsx");
    const mig20 = readSrc(
      "supabase/migrations/20261227000020_events_and_pilot_scorecard.sql"
    );

    expect(gemini).toContain("transcribeVoiceNoteWithGemini");
    expect((gemini.match(/store:\s*false/g) || []).length).toBeGreaterThanOrEqual(4);
    expect(captureFlow).toContain("[Voice note transcript]:");
    expect(mig20).toContain("trade_events");
    expect(mig20).toContain("pilot_scorecard_targets");
  });

  it("restricts logistics role strictly away from payments, costs, approvals, and reports (Phase D)", async () => {
    const {
      getDefaultPermissionsForRole,
      canConfirmPayments,
      canViewInternalCosts,
      canApproveQuotations,
      canManageShipments,
    } = await import("@/lib/auth/permissions");
    const { getVisibleMainNavItems } = await import("@/lib/navigation/crm-nav");

    const perms = getDefaultPermissionsForRole("logistics");
    expect(canConfirmPayments("logistics", perms)).toBe(false);
    expect(canViewInternalCosts("logistics", perms)).toBe(false);
    expect(canApproveQuotations("logistics", perms)).toBe(false);
    expect(canManageShipments("logistics")).toBe(true);

    const navIds = getVisibleMainNavItems("logistics").map((i) => i.id);
    expect(navIds).toContain("shipments");
    expect(navIds).not.toContain("payments");
    expect(navIds).not.toContain("reports");

    const reportsPage = readSrc("src/app/app/reports/page.tsx");
    expect(reportsPage).toContain('authContext.role === "logistics"');
  });

  it("fixes invalid Tailwind v3 inset-inline classes and gates report CSV export (Phase E)", () => {
    const pricingPage = readSrc("src/app/(marketing)/pricing/page.tsx");
    const homePage = readSrc("src/app/(marketing)/page.tsx");
    const exportRoute = readSrc("src/app/api/reports/export/route.ts");

    expect(pricingPage).not.toContain("inset-inline-");
    expect(pricingPage).toContain("end-6");
    expect(homePage).not.toContain("store: false");
    expect(exportRoute).toContain('authContext.role === "employee" || authContext.role === "logistics"');
    expect(exportRoute).toContain("status: 403");
  });
});
