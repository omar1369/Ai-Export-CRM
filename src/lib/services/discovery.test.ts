import { describe, it, expect } from "vitest";
import { findCompanyDuplicateMatches } from "@/lib/services/discovery";
import { executeTradeBuyerSearch } from "@/lib/integrations/trade-data-provider";
import { SearchDiscoverySchema } from "@/lib/validation/discovery";

describe("Track B2-4: Verified Buyer Discovery & Duplicate Guard", () => {
  it("validates HS codes cleanly and avoids unconfigured external billing", async () => {
    expect(
      SearchDiscoverySchema.safeParse({ hsCode: "bad-hs" }).success
    ).toBe(false);
    expect(
      SearchDiscoverySchema.safeParse({
        hsCode: "190219",
        countryCode: "de",
      }).success
    ).toBe(true);

    // Ensure unconfigured default returns 0 candidates and 0 billed units (never fakes telemetry)
    const savedUrl = process.env.TRADE_DATA_API_URL;
    const savedKey = process.env.TRADE_DATA_API_KEY;
    delete process.env.TRADE_DATA_API_URL;
    delete process.env.TRADE_DATA_API_KEY;

    try {
      const honestEmpty = await executeTradeBuyerSearch({
        hsCode: "190219",
        countryCode: "DE",
        useSandboxPreview: false,
      });
      expect(honestEmpty.providerConfigured).toBe(false);
      expect(honestEmpty.unitsConsumed).toBe(0);
      expect(honestEmpty.candidates).toHaveLength(0);

      const sandboxRes = await executeTradeBuyerSearch({
        hsCode: "190219",
        countryCode: "DE",
        useSandboxPreview: true,
      });
      expect(sandboxRes.isSandboxMode).toBe(true);
      expect(sandboxRes.unitsConsumed).toBe(0);
      expect(sandboxRes.candidates.length).toBeGreaterThanOrEqual(1);
      expect(sandboxRes.candidates.every((c) => c.isFixtureSample)).toBe(true);
    } finally {
      if (savedUrl !== undefined) process.env.TRADE_DATA_API_URL = savedUrl;
      if (savedKey !== undefined) process.env.TRADE_DATA_API_KEY = savedKey;
    }
  });

  it("detects duplicate CRM companies across normalized legal names and domains without auto-merging", () => {
    const existing = [
      {
        id: "co-1",
        name: "Mediterranean Foods GmbH",
        country_code: "DE",
        website: "https://medfoods.example.de",
      },
      {
        id: "co-2",
        name: "Nordic Grain Trading AB",
        country_code: "SE",
        website: "https://nordicgrain.se",
      },
    ];

    const nameCollision = findCompanyDuplicateMatches(
      "Mediterranean Foods Co.",
      null,
      existing
    );
    expect(nameCollision).toHaveLength(1);
    expect(nameCollision[0].id).toBe("co-1");

    const domainCollision = findCompanyDuplicateMatches(
      "Med Foods Europe",
      "http://www.medfoods.example.de/imports",
      existing
    );
    expect(domainCollision).toHaveLength(1);
    expect(domainCollision[0].matchReason).toBe("Matching website domain");

    const uniqueBuyer = findCompanyDuplicateMatches(
      "Alpen Gourmet AG",
      "https://alpengourmet.ch",
      existing
    );
    expect(uniqueBuyer).toHaveLength(0);
  });
});
