import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  buildBuyerSafePortalPayload,
  createBuyerPortalLink,
  hashPortalToken,
  resolveBuyerPortalByToken,
  revokeBuyerPortalLink,
} from "./portal";

interface MockPortalDb {
  organizations: Record<string, unknown>[];
  organization_settings: Record<string, unknown>[];
  deals: Record<string, unknown>[];
  buyer_portal_links: Record<string, unknown>[];
  quotations: Record<string, unknown>[];
  quotation_alternatives: Record<string, unknown>[];
  quotation_line_items: Record<string, unknown>[];
  quotation_charges: Record<string, unknown>[];
  artworks: Record<string, unknown>[];
  sample_requests: Record<string, unknown>[];
  orders: Record<string, unknown>[];
  shipments: Record<string, unknown>[];
}

const db: MockPortalDb = {
  organizations: [],
  organization_settings: [],
  deals: [],
  buyer_portal_links: [],
  quotations: [],
  quotation_alternatives: [],
  quotation_line_items: [],
  quotation_charges: [],
  artworks: [],
  sample_requests: [],
  orders: [],
  shipments: [],
};

function makeQuery(table: keyof MockPortalDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  const getFiltered = () => db[table].filter((r) => filters.every((f) => f(r)));

  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn((col: string, val: unknown) => {
      filters.push((r) => r[col] === val);
      return builder;
    }),
    neq: vi.fn((col: string, val: unknown) => {
      filters.push((r) => r[col] !== val);
      return builder;
    }),
    in: vi.fn((col: string, vals: unknown[]) => {
      filters.push((r) => vals.includes(r[col]));
      return builder;
    }),
    is: vi.fn((col: string, val: unknown) => {
      filters.push((r) => (r[col] ?? null) === val);
      return builder;
    }),
    order: vi.fn(() => builder),
    maybeSingle: vi.fn(() =>
      Promise.resolve({ data: getFiltered()[0] || null, error: null })
    ),
    single: vi.fn(() => {
      const item = getFiltered()[0] || null;
      return Promise.resolve({
        data: item,
        error: item ? null : { message: "Not found" },
      });
    }),
    then: (resolve: (val: unknown) => void) =>
      resolve({ data: getFiltered(), error: null }),
  };

  return builder;
}

const createMockClient = () => ({
  from: vi.fn((table: keyof MockPortalDb) => ({
    select: vi.fn(() => makeQuery(table)),
    insert: vi.fn((rows: Record<string, unknown> | Record<string, unknown>[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const inserted = list.map((r, idx) => {
        const rec: Record<string, unknown> = {
          id: `${table}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          created_at: new Date().toISOString(),
          ...r,
        };
        db[table].push(rec);
        return rec;
      });
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: inserted[0], error: null })),
        })),
        then: (resolve: (val: unknown) => void) =>
          resolve({ data: inserted, error: null }),
      };
    }),
    update: vi.fn((updates: Record<string, unknown>) => {
      const updateFilters: Array<(r: Record<string, unknown>) => boolean> = [];
      const chain = {
        eq: vi.fn((col: string, val: unknown) => {
          updateFilters.push((r) => r[col] === val);
          return chain;
        }),
        then: (resolve: (val: unknown) => void) => {
          db[table].forEach((row) => {
            if (updateFilters.every((f) => f(row))) {
              Object.assign(row, updates);
            }
          });
          resolve({ error: null });
        },
      };
      return chain;
    }),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockClient()),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => createMockClient()),
}));

describe("Track B2-3: Token-Scoped Buyer Portal Security & Whitelisting", () => {
  beforeEach(() => {
    db.organizations = [{ id: "org-1", name: "Global Exporter" }];
    db.organization_settings = [
      {
        organization_id: "org-1",
        seller_legal_name: "Global Exporter Co.",
        seller_address: "Maritime Trade Zone",
      },
    ];
    db.deals = [
      {
        id: "deal-1",
        organization_id: "org-1",
        name: "Rotterdam Retail Offer",
        owner_user_id: "rep-1",
        created_by: "rep-1",
        external_companies: { name: "EuroRetail BV" },
      },
    ];
    db.buyer_portal_links = [];
    db.quotations = [
      {
        id: "q-approved",
        organization_id: "org-1",
        deal_id: "deal-1",
        quote_number: "Q-APPROVED-1",
        current_version: 1,
        status: "approved",
        currency_code: "USD",
        incoterm: "CIF",
      },
      {
        id: "q-draft",
        organization_id: "org-1",
        deal_id: "deal-1",
        quote_number: "Q-DRAFT-SECRET",
        current_version: 1,
        status: "draft",
        currency_code: "USD",
        incoterm: "FOB",
      },
    ];
    db.artworks = [
      {
        id: "art-approved",
        organization_id: "org-1",
        deal_id: "deal-1",
        product_name: "Carton A Proof",
        current_version: 1,
        status: "approved",
      },
      {
        id: "art-internal",
        organization_id: "org-1",
        deal_id: "deal-1",
        product_name: "Internal Unapproved Proof",
        current_version: 1,
        status: "internal_review",
      },
    ];
    db.sample_requests = [];
    db.orders = [];
    db.shipments = [];
    vi.clearAllMocks();
  });

  it("filters unapproved quotes and internal artworks cleanly via buyer-safe whitelist", () => {
    const filtered = buildBuyerSafePortalPayload({
      link: {
        label: "Deal Room",
        expiresAt: "2026-12-30T00:00:00Z",
        shareQuotations: true,
        shareArtworks: true,
        shareSamples: true,
        shareShipments: true,
      },
      sellerName: "Seller Co",
      sellerAddress: "Port",
      dealName: "Offer",
      buyerCompanyName: "Buyer BV",
      quotations: [
        {
          id: "q-approved",
          quoteNumber: "Q-APP",
          version: 1,
          statusLabel: "approved",
          currencyCode: "USD",
          incoterm: "FOB",
          namedPlace: null,
          validityDate: null,
          paymentTerms: null,
          confirmedDispatchTiming: null,
          alternatives: [],
        },
        {
          id: "q-draft",
          quoteNumber: "Q-DRAFT",
          version: 1,
          statusLabel: "draft",
          currencyCode: "USD",
          incoterm: "FOB",
          namedPlace: null,
          validityDate: null,
          paymentTerms: null,
          confirmedDispatchTiming: null,
          alternatives: [],
        },
      ],
      rawQuotationStatuses: new Map([
        ["q-approved", "approved"],
        ["q-draft", "draft"],
      ]),
      artworks: [
        {
          id: "art-1",
          productName: "Approved Carton",
          skuCode: null,
          packagingFormat: null,
          currentVersion: 1,
          status: "approved",
          confirmedProductionDate: null,
          confirmedDispatchDate: null,
          latestFileName: "proof.pdf",
        },
        {
          id: "art-2",
          productName: "Preparing Internal Proof",
          skuCode: null,
          packagingFormat: null,
          currentVersion: 1,
          status: "internal_review",
          confirmedProductionDate: null,
          confirmedDispatchDate: null,
          latestFileName: "draft.pdf",
        },
      ],
      samples: [],
      shipments: [],
    });

    expect(filtered.quotations.map((q) => q.id)).toEqual(["q-approved"]);
    expect(filtered.artworks.map((a) => a.id)).toEqual(["art-1"]);
  });

  it("hashes tokens at rest, resolves strictly approved deal data, and blocks revoked links", async () => {
    const { link, rawToken } = await createBuyerPortalLink(
      "org-1",
      "rep-1",
      "employee",
      {
        deal_id: "deal-1",
        label: "EuroRetail Portal",
        expires_in_days: 7,
      }
    );

    expect(db.buyer_portal_links[0].token_hash).toBe(hashPortalToken(rawToken));
    expect(db.buyer_portal_links[0].token_hash).not.toBe(rawToken);

    const portal = await resolveBuyerPortalByToken(rawToken);
    expect(portal).not.toBeNull();
    expect(portal?.dealName).toBe("Rotterdam Retail Offer");
    expect(portal?.quotations.map((q) => q.quoteNumber)).toEqual(["Q-APPROVED-1"]);
    expect(portal?.artworks.map((a) => a.productName)).toEqual(["Carton A Proof"]);

    // Revoking disables portal immediately
    await revokeBuyerPortalLink("org-1", "rep-1", "employee", link.id);
    const revokedPortal = await resolveBuyerPortalByToken(rawToken);
    expect(revokedPortal).toBeNull();
  });
});
