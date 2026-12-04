import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  appendUnsubscribeFooter,
  evaluateConsentGate,
  hashUnsubscribeToken,
  renderOutreachTemplate,
} from "@/lib/services/outreach";
import { CreateCampaignSchema } from "@/lib/validation/outreach";

describe("Track B2-4: Consent-Gated Outreach Campaigns & Unsubscribe Security", () => {
  it("hashes unsubscribe tokens deterministically with SHA-256 without storing plaintext", () => {
    const raw = "unsub-test-token-2026";
    const h1 = hashUnsubscribeToken(raw);
    const h2 = hashUnsubscribeToken("  unsub-test-token-2026 ");
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toContain(raw);
  });

  it("blocks contacts without explicit opted_in consent and pauses opted_out contacts", () => {
    const pendingGate = evaluateConsentGate("pending");
    expect(pendingGate.allowed).toBe(false);
    expect(pendingGate.enrollmentStatus).toBe("blocked_no_consent");

    const missingGate = evaluateConsentGate(null);
    expect(missingGate.allowed).toBe(false);
    expect(missingGate.enrollmentStatus).toBe("blocked_no_consent");

    const revokedGate = evaluateConsentGate("opted_out");
    expect(revokedGate.allowed).toBe(false);
    expect(revokedGate.enrollmentStatus).toBe("paused_unsubscribed");

    const validGate = evaluateConsentGate("opted_in");
    expect(validGate.allowed).toBe(true);
    expect(validGate.enrollmentStatus).toBe("enrolled");
    expect(validGate.reason).toBeNull();
  });

  it("renders placeholders safely and always embeds one-click unsubscribe footer", () => {
    const body = renderOutreachTemplate(
      "Dear {{contact_name}} at {{company_name}} ({{country}} / HS {{hs_code}})",
      {
        fullName: "Nadia Mansour",
        companyName: "Mediterranean Imports GmbH",
        countryCode: "DE",
        hsCode: "190219",
      }
    );
    expect(body).toBe(
      "Dear Nadia Mansour at Mediterranean Imports GmbH (DE / HS 190219)"
    );

    const url = "https://dex.example/unsubscribe/tok123";
    const emailWithFooter = appendUnsubscribeFooter(body, url, "email");
    expect(emailWithFooter).toContain(url);
    expect(appendUnsubscribeFooter(emailWithFooter, url, "email")).toBe(
      emailWithFooter
    );
  });

  it("validates campaign metadata and enforces DB consent-gate & append-only audit invariants", () => {
    const valid = CreateCampaignSchema.safeParse({
      name: "Anuga 2026 Pasta Outreach",
      targetCountryCode: "de",
      targetHsCode: "190219",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.targetCountryCode).toBe("DE");
    }

    const migrationPath = path.resolve(
      process.cwd(),
      "supabase/migrations/20261204000016_b2_outreach_and_discovery.sql"
    );
    const sql = fs.readFileSync(migrationPath, "utf8");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("get_user_org_ids()");
    expect(sql).toContain("CHECK (require_explicit_consent = TRUE)");
    expect(sql).toContain(
      "GRANT SELECT, INSERT ON public.consent_audit_events TO authenticated;"
    );
  });
});
