import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createQuotation,
  getQuotationById,
  saveQuotationEdits,
  transitionQuotationStatus,
} from "./quotations";
import { ForbiddenError } from "@/lib/auth/authorization";
import { generateQuotationPdfBuffer } from "@/lib/pdf/quotation-pdf";

interface MockDb {
  deals: Record<string, unknown>[];
  quotations: Record<string, unknown>[];
  quotation_alternatives: Record<string, unknown>[];
  quotation_line_items: Record<string, unknown>[];
  quotation_charges: Record<string, unknown>[];
  quotation_versions: Record<string, unknown>[];
  price_lists: Record<string, unknown>[];
  price_list_items: Record<string, unknown>[];
}

const db: MockDb = {
  deals: [],
  quotations: [],
  quotation_alternatives: [],
  quotation_line_items: [],
  quotation_charges: [],
  quotation_versions: [],
  price_lists: [],
  price_list_items: [],
};

function makeQuery(table: keyof MockDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];

  const getFiltered = () => db[table].filter((r) => filters.every((f) => f(r)));

  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn((col: string, val: unknown) => {
      filters.push((r) => r[col] === val);
      return builder;
    }),
    in: vi.fn((col: string, vals: unknown[]) => {
      filters.push((r) => vals.includes(r[col]));
      return builder;
    }),
    order: vi.fn(() => builder),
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

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockDb) => ({
    select: vi.fn(() => makeQuery(table)),
    insert: vi.fn((rows: Record<string, unknown> | Record<string, unknown>[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const inserted = list.map((r, idx) => {
        const rec: Record<string, unknown> = {
          id: `${table}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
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
    upsert: vi.fn((row: Record<string, unknown>) => {
      const existingIdx = db[table].findIndex(
        (r) =>
          r.quotation_id === row.quotation_id &&
          r.version_number === row.version_number
      );
      if (existingIdx >= 0) {
        db[table][existingIdx] = { ...db[table][existingIdx], ...row };
      } else {
        db[table].push({
          id: `${table}-${Date.now()}`,
          created_at: new Date().toISOString(),
          ...row,
        });
      }
      return Promise.resolve({ error: null });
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
    delete: vi.fn(() => {
      const delFilters: Array<(r: Record<string, unknown>) => boolean> = [];
      const chain = {
        eq: vi.fn((col: string, val: unknown) => {
          delFilters.push((r) => r[col] === val);
          return chain;
        }),
        then: (resolve: (val: unknown) => void) => {
          db[table] = db[table].filter((r) => !delFilters.every((f) => f(r)));
          resolve({ error: null });
        },
      };
      return chain;
    }),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

import { getOrganizationSettings } from "@/lib/services/settings";

vi.mock("@/lib/services/settings", () => ({
  getOrganizationSettings: vi.fn(async () => ({
    name: "Global Exporter",
    defaultCurrency: "USD",
    defaultIncoterm: "FOB",
    minGrossMarginPct: null,
    sellerLegalName: "Global Exporter Ltd.",
    sellerTaxId: "TAX-123",
    sellerAddress: "Port District",
    sellerBankDetails: "IBAN-TEST",
  })),
}));

describe("M3 Quotations Service & Security Gates", () => {
  beforeEach(() => {
    db.deals = [
      {
        id: "deal-1",
        organization_id: "org-1",
        name: "Mediterranean Retail Offer",
        owner_user_id: "emp-1",
        created_by: "emp-1",
      },
    ];
    db.quotations = [];
    db.quotation_alternatives = [];
    db.quotation_line_items = [];
    db.quotation_charges = [];
    db.quotation_versions = [];
    vi.clearAllMocks();
  });

  it("strips internal_unit_cost and internalMargin from employees lacking canViewInternalCosts", async () => {
    const quote = await createQuotation("org-1", "admin-1", "admin", undefined, {
      deal_id: "deal-1",
      currency_code: "USD",
      incoterm: "CIF",
    });

    await saveQuotationEdits(
      "org-1",
      "admin-1",
      "admin",
      undefined,
      quote.id,
      {
        currency_code: "USD",
        incoterm: "CIF",
        alternatives: [
          {
            label: "Option A",
            is_selected_by_buyer: false,
            lines: [
              {
                product_name: "Export Carton Grade A",
                quantity: 100,
                unit: "cartons",
                unit_price: 25,
                discount_pct: 0,
                tax_pct: 0,
                internal_unit_cost: 15.5,
              },
            ],
            charges: [
              {
                charge_type: "freight",
                label: "Ocean Freight",
                handling_status: "separate",
                is_required: true,
                amount: 450,
              },
            ],
          },
        ],
      }
    );

    const adminView = await getQuotationById("org-1", quote.id, {
      callerRole: "admin",
      callerPermissions: {
        canConfirmPayments: true,
        canViewInternalCosts: true,
        canApproveQuotations: true,
        maxDiscountPct: 100,
      },
    });
    expect(adminView.alternatives[0].lines[0].internalUnitCost).toBe(15.5);
    expect(adminView.alternatives[0].totals.internalMargin).not.toBeNull();
    expect(adminView.alternatives[0].totals.internalMargin?.grossProfit).toBe(950);

    const employeeView = await getQuotationById("org-1", quote.id, {
      callerRole: "employee",
      callerPermissions: {
        canConfirmPayments: false,
        canViewInternalCosts: false,
        canApproveQuotations: false,
        maxDiscountPct: 5,
      },
    });
    expect(employeeView.alternatives[0].lines[0].internalUnitCost).toBeNull();
    expect(employeeView.alternatives[0].totals.internalMargin).toBeNull();

    // PDF never leaks cost markers
    const pdfBuf = generateQuotationPdfBuffer({
      quoteNumber: employeeView.quoteNumber,
      version: employeeView.currentVersion,
      statusLabel: employeeView.statusLabel,
      currencyCode: employeeView.currencyCode,
      incoterm: employeeView.incoterm,
      namedPlace: employeeView.namedPlace,
      paymentTerms: employeeView.paymentTerms,
      validityDate: employeeView.validityDate,
      confirmedDispatchTiming: employeeView.confirmedDispatchTiming,
      exclusions: employeeView.exclusions,
      sellerHeader: employeeView.sellerHeaderSnapshot,
      buyerName: employeeView.contactName || "Mediterranean Buyer",
      companyName: employeeView.companyName,
      alternatives: employeeView.alternatives.map((a) => ({
        label: a.label,
        notes: a.notes,
        lines: a.lines,
        charges: a.charges,
        totals: a.totals,
      })),
    });
    const pdfText = pdfBuf.toString("utf8");
    expect(pdfText.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfText).not.toContain("15.5");
    expect(pdfText).not.toContain("Internal Cost");
  });

  it("blocks quotation approval when required charges remain awaiting_confirmation or discount exceeds cap", async () => {
    const quote = await createQuotation("org-1", "emp-1", "employee", undefined, {
      deal_id: "deal-1",
    });

    // Newly created draft has default awaiting_confirmation charges -> submit must fail
    await expect(
      transitionQuotationStatus("org-1", "emp-1", "employee", undefined, quote.id, {
        action: "submit_for_approval",
      })
    ).rejects.toThrow("Awaiting Confirmation");

    // Resolve charges, apply 18% discount (manager cap 10%)
    await saveQuotationEdits("org-1", "emp-1", "employee", undefined, quote.id, {
      currency_code: "USD",
      incoterm: "FOB",
      alternatives: [
        {
          label: "Option A",
          is_selected_by_buyer: false,
          lines: [
            {
              product_name: "Test Commodity",
              quantity: 50,
              unit: "cartons",
              unit_price: 20,
              discount_pct: 18,
              tax_pct: 0,
            },
          ],
          charges: [
            {
              charge_type: "freight",
              label: "Ocean Freight",
              handling_status: "excluded",
              is_required: true,
              amount: 0,
            },
          ],
        },
      ],
    });

    // Employee tries to approve -> ForbiddenError
    await expect(
      transitionQuotationStatus("org-1", "emp-1", "employee", undefined, quote.id, {
        action: "approve",
      })
    ).rejects.toThrow(ForbiddenError);

    // Manager with maxDiscountPct: 10 tries to approve 18% discount -> ForbiddenError
    await expect(
      transitionQuotationStatus(
        "org-1",
        "mgr-1",
        "manager",
        {
          canConfirmPayments: false,
          canViewInternalCosts: true,
          canApproveQuotations: true,
          maxDiscountPct: 10,
        },
        quote.id,
        { action: "approve" }
      )
    ).rejects.toThrow(ForbiddenError);

    // Admin approves cleanly
    const approved = await transitionQuotationStatus(
      "org-1",
      "admin-1",
      "admin",
      undefined,
      quote.id,
      { action: "approve" }
    );
    expect(approved.status).toBe("approved");
    expect(approved.currentVersion).toBe(1);

    // Modifying approved quotation locks v1 & spawns v2 Draft (Gate #5)
    const v2 = await saveQuotationEdits("org-1", "emp-1", "employee", undefined, quote.id, {
      currency_code: "USD",
      incoterm: "CIF",
      alternatives: [
        {
          label: "Option A",
          is_selected_by_buyer: false,
          lines: [
            {
              product_name: "Test Commodity",
              quantity: 60,
              unit: "cartons",
              unit_price: 20,
              discount_pct: 5,
              tax_pct: 0,
            },
          ],
          charges: [
            {
              charge_type: "freight",
              label: "Ocean Freight",
              handling_status: "separate",
              is_required: true,
              amount: 300,
            },
          ],
        },
      ],
    });
    expect(v2.currentVersion).toBe(2);
    expect(v2.status).toBe("draft");
    expect(v2.versions.some((v) => v.versionNumber === 1 && v.isLocked)).toBe(true);
  });

  it("enforces organization minGrossMarginPct floor on CFR quote approval with Admin override reason", async () => {
    vi.mocked(getOrganizationSettings).mockResolvedValueOnce({
      organizationId: "org-1",
      name: "Regina Simulation",
      slug: "regina-simulation",
      businessType: "Pasta",
      defaultCurrency: "USD",
      defaultTimezone: "Africa/Cairo",
      defaultFollowupHours: 24,
      defaultMaxDiscountPct: 12,
      minGrossMarginPct: 12,
      defaultIncoterm: "CFR",
      sellerLegalName: "Regina Pasta",
      sellerTaxId: null,
      sellerAddress: null,
      sellerBankDetails: null,
      featureFlags: {},
      updatedAt: new Date().toISOString(),
    });

    const quote = await createQuotation("org-1", "emp-1", "employee", undefined, {
      deal_id: "deal-1",
      incoterm: "CFR",
    });

    // Losing $10.50 CFR offer: $21,000 - $16,400 - $2,400 = $2,200 (10.48% < 12% floor)
    await saveQuotationEdits("org-1", "admin-1", "admin", undefined, quote.id, {
      currency_code: "USD",
      incoterm: "CFR",
      alternatives: [
        {
          label: "Option A — Match $10.50 CFR",
          is_selected_by_buyer: false,
          lines: [
            {
              product_name: "Spaghetti 400g",
              quantity: 2000,
              unit: "cartons",
              unit_price: 10.5,
              discount_pct: 0,
              tax_pct: 0,
              internal_unit_cost: 8.2,
            },
          ],
          charges: [
            {
              charge_type: "freight",
              label: "Sea Freight",
              handling_status: "included",
              is_required: true,
              amount: 2400,
            },
          ],
        },
      ],
    });

    // Even a manager WITHOUT cost view cannot approve below 12% floor!
    vi.mocked(getOrganizationSettings).mockResolvedValue({
      organizationId: "org-1",
      name: "Regina Simulation",
      slug: "regina-simulation",
      businessType: "Pasta",
      defaultCurrency: "USD",
      defaultTimezone: "Africa/Cairo",
      defaultFollowupHours: 24,
      defaultMaxDiscountPct: 12,
      minGrossMarginPct: 12,
      defaultIncoterm: "CFR",
      sellerLegalName: "Regina Pasta",
      sellerTaxId: null,
      sellerAddress: null,
      sellerBankDetails: null,
      featureFlags: {},
      updatedAt: new Date().toISOString(),
    });

    await expect(
      transitionQuotationStatus(
        "org-1",
        "mgr-1",
        "manager",
        {
          canConfirmPayments: false,
          canViewInternalCosts: false,
          canApproveQuotations: true,
          maxDiscountPct: 25,
        },
        quote.id,
        { action: "approve" }
      )
    ).rejects.toThrow(/10\.48%.*12%/);

    // Admin without override reason is rejected
    await expect(
      transitionQuotationStatus("org-1", "admin-1", "admin", undefined, quote.id, {
        action: "approve",
      })
    ).rejects.toThrow(/Admin override required/);

    // Admin WITH explicit override reason succeeds
    const overridden = await transitionQuotationStatus(
      "org-1",
      "admin-1",
      "admin",
      undefined,
      quote.id,
      { action: "approve", change_notes: "Strategic market entry exception approved by owner" }
    );
    expect(overridden.status).toBe("approved");
  });
});
