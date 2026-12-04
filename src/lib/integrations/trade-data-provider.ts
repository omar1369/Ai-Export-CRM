import { z } from "zod";

export interface TradeBuyerCandidate {
  externalSourceId: string;
  companyName: string;
  countryCode: string;
  city: string | null;
  website: string | null;
  hsCode: string;
  productDescription: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  shipmentCount12m: number | null;
  verificationSource: string;
  isFixtureSample: boolean;
}

export interface TradeSearchResult {
  providerName: string;
  providerConfigured: boolean;
  isSandboxMode: boolean;
  statusMessage: string;
  unitsConsumed: number;
  candidates: TradeBuyerCandidate[];
}

export interface TradeProviderStatus {
  providerName: string;
  configured: boolean;
  missingEnvVars: string[];
  docsNote: string;
}

const ExternalCandidateSchema = z.object({
  id: z.string().min(1),
  companyName: z.string().min(1),
  countryCode: z.string().length(2),
  city: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  hsCode: z.string().min(2),
  productDescription: z.string().optional(),
  contactName: z.string().nullable().optional(),
  contactEmail: z.string().nullable().optional(),
  contactPhone: z.string().nullable().optional(),
  shipmentCount12m: z.number().int().nonnegative().nullable().optional(),
  verificationSource: z.string().optional(),
});

const ExternalResponseSchema = z.object({
  results: z.array(ExternalCandidateSchema),
});

/**
 * Isolated, explicitly marked fixture directory used ONLY when the user explicitly
 * ticks Sandbox Preview because live external Trade Data API credentials are unset.
 * Never presented as real customer telemetry.
 */
const SANDBOX_FIXTURE_CANDIDATES: TradeBuyerCandidate[] = [
  {
    externalSourceId: "sandbox-de-nordic-01",
    companyName: "Rheinland Lebensmittel Import GmbH [Sandbox Fixture]",
    countryCode: "DE",
    city: "Hamburg",
    website: "https://example.invalid/rheinland-fixture",
    hsCode: "190219",
    productDescription: "Dry Pasta & Couscous Preparations (Fixture Sample)",
    contactName: "Lukas Meyer (Sample Buyer)",
    contactEmail: "procurement.fixture@example.invalid",
    contactPhone: null,
    shipmentCount12m: 14,
    verificationSource: "Sandbox Schema Fixture (Not Live Manifest)",
    isFixtureSample: true,
  },
  {
    externalSourceId: "sandbox-gb-meridian-02",
    companyName: "Thames Valley Fine Foods Ltd [Sandbox Fixture]",
    countryCode: "GB",
    city: "London",
    website: "https://example.invalid/thames-fixture",
    hsCode: "200290",
    productDescription: "Preserved Tomatoes & Sauces (Fixture Sample)",
    contactName: "Claire Patel (Sample Buyer)",
    contactEmail: "buying.fixture@example.invalid",
    contactPhone: null,
    shipmentCount12m: 9,
    verificationSource: "Sandbox Schema Fixture (Not Live Manifest)",
    isFixtureSample: true,
  },
  {
    externalSourceId: "sandbox-sa-riyadh-03",
    companyName: "Al-Mina Commercial Distribution Co. [Sandbox Fixture]",
    countryCode: "SA",
    city: "Jeddah",
    website: "https://example.invalid/almina-fixture",
    hsCode: "190219",
    productDescription: "Packaged Cereal & Pasta Staples (Fixture Sample)",
    contactName: "Tariq Al-Harbi (Sample Buyer)",
    contactEmail: "imports.fixture@example.invalid",
    contactPhone: null,
    shipmentCount12m: 22,
    verificationSource: "Sandbox Schema Fixture (Not Live Manifest)",
    isFixtureSample: true,
  },
];

export function getTradeProviderStatus(): TradeProviderStatus {
  const apiUrl = process.env.TRADE_DATA_API_URL?.trim();
  const apiKey = process.env.TRADE_DATA_API_KEY?.trim();
  const providerName =
    process.env.TRADE_DATA_PROVIDER?.trim() || (apiUrl ? "custom_trade_api" : "unconfigured");

  const missingEnvVars: string[] = [];
  if (!apiUrl) missingEnvVars.push("TRADE_DATA_API_URL");
  if (!apiKey) missingEnvVars.push("TRADE_DATA_API_KEY");

  return {
    providerName,
    configured: Boolean(apiUrl && apiKey),
    missingEnvVars,
    docsNote:
      "Connect an authorized B2B customs/trade intelligence provider (e.g. ImportYeti, Panjiva, or UN Comtrade endpoint) via TRADE_DATA_API_URL and TRADE_DATA_API_KEY.",
  };
}

/**
 * Queries either the configured external TradeDataProvider HTTPS API or,
 * when explicitly requested in unconfigured mode, returns visibly flagged
 * sandbox schema fixtures so duplicate checks and quota tracking can be inspected safely.
 */
export async function executeTradeBuyerSearch(params: {
  hsCode: string;
  countryCode?: string;
  productKeyword?: string;
  useSandboxPreview: boolean;
}): Promise<TradeSearchResult> {
  const status = getTradeProviderStatus();
  const apiUrl = process.env.TRADE_DATA_API_URL?.trim();
  const apiKey = process.env.TRADE_DATA_API_KEY?.trim();

  if (apiUrl && apiKey) {
    const endpoint = new URL(apiUrl);
    endpoint.searchParams.set("hsCode", params.hsCode);
    if (params.countryCode) endpoint.searchParams.set("country", params.countryCode);
    if (params.productKeyword) endpoint.searchParams.set("q", params.productKeyword);

    const response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(
        `Trade data provider returned HTTP ${response.status}. Check TRADE_DATA_API_URL / TRADE_DATA_API_KEY.`
      );
    }

    const rawJson: unknown = await response.json();
    const parsed = ExternalResponseSchema.parse(rawJson);

    return {
      providerName: status.providerName,
      providerConfigured: true,
      isSandboxMode: false,
      statusMessage: `Returned ${parsed.results.length} verified records from ${status.providerName}.`,
      unitsConsumed: 1,
      candidates: parsed.results.map((r) => ({
        externalSourceId: r.id,
        companyName: r.companyName,
        countryCode: r.countryCode.toUpperCase(),
        city: r.city ?? null,
        website: r.website ?? null,
        hsCode: r.hsCode,
        productDescription: r.productDescription || `HS ${r.hsCode}`,
        contactName: r.contactName ?? null,
        contactEmail: r.contactEmail ?? null,
        contactPhone: r.contactPhone ?? null,
        shipmentCount12m: r.shipmentCount12m ?? null,
        verificationSource: r.verificationSource || status.providerName,
        isFixtureSample: false,
      })),
    };
  }

  if (!params.useSandboxPreview) {
    return {
      providerName: "unconfigured",
      providerConfigured: false,
      isSandboxMode: false,
      statusMessage:
        "No live Trade Data API credentials are configured (TRADE_DATA_API_URL / TRADE_DATA_API_KEY). Zero external calls were billed. Enable Sandbox Schema Preview or add a verified trade manifest buyer manually.",
      unitsConsumed: 0,
      candidates: [],
    };
  }

  const normalizedHs = params.hsCode.trim();
  const filtered = SANDBOX_FIXTURE_CANDIDATES.filter((c) => {
    const countryMatch =
      !params.countryCode || c.countryCode.toUpperCase() === params.countryCode.toUpperCase();
    const hsMatch =
      c.hsCode.startsWith(normalizedHs.slice(0, 4)) ||
      normalizedHs.startsWith(c.hsCode.slice(0, 4)) ||
      normalizedHs.length < 4;
    const kwMatch =
      !params.productKeyword ||
      `${c.companyName} ${c.productDescription}`
        .toLowerCase()
        .includes(params.productKeyword.toLowerCase());
    return countryMatch && (hsMatch || Boolean(params.countryCode)) && kwMatch;
  });

  const finalList = filtered.length > 0 ? filtered : SANDBOX_FIXTURE_CANDIDATES.slice(0, 2);

  return {
    providerName: "sandbox_schema_preview",
    providerConfigured: false,
    isSandboxMode: true,
    statusMessage:
      "Showing visibly marked Sandbox Schema Fixtures (not live customs telemetry). Configure TRADE_DATA_API_URL + TRADE_DATA_API_KEY for live customs manifests.",
    unitsConsumed: 0,
    candidates: finalList.map((item) => ({
      ...item,
      hsCode: normalizedHs,
    })),
  };
}
