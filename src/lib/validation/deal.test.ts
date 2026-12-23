import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CreateDealSchema } from "./deal";

const SRC_DIR = path.resolve(__dirname, "../..");

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase 2 Data Integrity & Workflow Truth", () => {
  const validCompanyId = "11111111-1111-4111-8111-111111111111";
  const validContactId = "22222222-2222-4222-8222-222222222222";

  it("requires buyer company and at least one contact when creating a deal", () => {
    const missingBoth = CreateDealSchema.safeParse({ name: "Test Deal" });
    expect(missingBoth.success).toBe(false);

    const missingContact = CreateDealSchema.safeParse({
      name: "Test Deal",
      external_company_id: validCompanyId,
      contact_ids: [],
    });
    expect(missingContact.success).toBe(false);

    const missingCompany = CreateDealSchema.safeParse({
      name: "Test Deal",
      contact_ids: [validContactId],
    });
    expect(missingCompany.success).toBe(false);

    const valid = CreateDealSchema.safeParse({
      name: "Frozen Vegetables Container",
      external_company_id: validCompanyId,
      contact_ids: [validContactId],
    });
    expect(valid.success).toBe(true);
  });

  it("contains zero hardcoded partner@exportbuyer.com placeholder emails in src/", () => {
    const files = collectFiles(SRC_DIR, [".ts", ".tsx"]);
    const offenders: string[] = [];
    for (const file of files) {
      if (file.endsWith("deal.test.ts")) continue;
      const content = fs.readFileSync(file, "utf8");
      if (content.includes("partner@exportbuyer.com")) {
        offenders.push(path.relative(SRC_DIR, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("gates Customer PDF route on approved status and linked contact", () => {
    const routeCode = fs.readFileSync(
      path.join(SRC_DIR, "app/api/quotations/[id]/pdf/route.ts"),
      "utf8"
    );
    expect(routeCode).toContain('["approved", "sent", "accepted"].includes(quotation.status)');
    expect(routeCode).toContain("if (!quotation.contactId)");
  });

  it("gates Draft Cover Email service on approved status and real contact email", () => {
    const serviceCode = fs.readFileSync(
      path.join(SRC_DIR, "lib/services/quotations.ts"),
      "utf8"
    );
    expect(serviceCode).toContain("ALLOWED_COVER_EMAIL_STATUSES");
    expect(serviceCode).toContain("Quotation must be approved before drafting a cover email");
    expect(serviceCode).toContain("does not have a valid email address");
  });

  it("reuses evaluateBuyerBriefStatus in both follow-ups alerts and deal header", () => {
    const followUpsCode = fs.readFileSync(
      path.join(SRC_DIR, "lib/services/follow-ups.ts"),
      "utf8"
    );
    const dealHeaderCode = fs.readFileSync(
      path.join(SRC_DIR, "components/deals/deal-detail-view.tsx"),
      "utf8"
    );
    expect(followUpsCode).toContain("evaluateBuyerBriefStatus");
    expect(dealHeaderCode).toContain("evaluateBuyerBriefStatus");
  });
});
