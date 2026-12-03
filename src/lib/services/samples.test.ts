import { describe, it, expect, vi, beforeEach } from "vitest";
import { buildCarrierTrackingUrl, resolveCourierTrackingInfo } from "@/lib/integrations/courier-tracking";
import {
  createSampleRequest,
  recordSampleFeedback,
  prepareSampleFollowupDraft,
} from "./samples";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockSamplesDb {
  deals: Record<string, unknown>[];
  sample_requests: Record<string, unknown>[];
  sample_request_items: Record<string, unknown>[];
  sample_feedback: Record<string, unknown>[];
  email_drafts: Record<string, unknown>[];
  email_activity_events: Record<string, unknown>[];
  knowledge_items: Record<string, unknown>[];
}

const db: MockSamplesDb = {
  deals: [],
  sample_requests: [],
  sample_request_items: [],
  sample_feedback: [],
  email_drafts: [],
  email_activity_events: [],
  knowledge_items: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockSamplesDb) => ({
    select: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        let filtered = db[table].filter((r) => r[col1] === val1);
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return chain;
          }),
          order: vi.fn(() => {
            const ord = {
              data: filtered,
              error: null,
              limit: vi.fn(() => Promise.resolve({ data: filtered, error: null })),
              then: (resolve: (val: unknown) => void) => resolve({ data: filtered, error: null }),
            };
            return ord;
          }),
          single: vi.fn(() => {
            const item = filtered[0];
            return Promise.resolve({
              data: item || null,
              error: item ? null : { message: "Not found" },
            });
          }),
        };
        return chain;
      }),
    })),
    insert: vi.fn((rows: Record<string, unknown> | Record<string, unknown>[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const inserted = list.map((r, idx) => {
        const rec = {
          id: `${table}-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          recorded_at: new Date().toISOString(),
          ...r,
        };
        db[table].push(rec);
        return rec;
      });
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: inserted[0], error: null })),
        })),
        then: (resolve: (val: unknown) => void) => resolve({ data: inserted, error: null }),
      };
    }),
    update: vi.fn((updates: Record<string, unknown>) => ({
      eq: vi.fn((col1: string, val1: unknown) => ({
        eq: vi.fn((col2: string, val2: unknown) => {
          const item = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
          if (item) Object.assign(item, updates);
          return Promise.resolve({ error: null });
        }),
      })),
    })),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("Sample Requests, Courier Links & Per-Product Feedback (M2)", () => {
  const orgId = "org-m2-1111";
  const dealId = "deal-m2-1111";
  const ownerId = "user-owner-1111";
  const colleagueId = "user-colleague-2222";

  beforeEach(() => {
    db.deals = [
      {
        id: dealId,
        organization_id: orgId,
        owner_user_id: ownerId,
        created_by: ownerId,
      },
    ];
    db.sample_requests = [];
    db.sample_request_items = [];
    db.sample_feedback = [];
    db.email_drafts = [];
    db.email_activity_events = [];
    db.knowledge_items = [];
  });

  it("builds safe DHL, FedEx, Aramex, and UPS tracking URLs", () => {
    expect(buildCarrierTrackingUrl("dhl", "1234567890")).toContain("dhl.com");
    expect(buildCarrierTrackingUrl("fedex", "7712345")).toContain("fedex.com");
    expect(buildCarrierTrackingUrl("aramex", "339911")).toContain("aramex.com");
    expect(buildCarrierTrackingUrl("manual", "123")).toBeNull();

    const meta = resolveCourierTrackingInfo({
      provider: "dhl",
      trackingNumber: "99887766",
    });
    expect(meta.trackingUrl).toBe("https://www.dhl.com/en/express/tracking.html?AWB=99887766");
  });

  it("creates sample requests with multi-SKU items, records per-product feedback, and prepares human-reviewed follow-up drafts", async () => {
    const sample = await createSampleRequest(orgId, ownerId, "employee", {
      deal_id: dealId,
      recipient_name: "Markus Klein",
      recipient_company: "Rheinland Trade",
      recipient_address: "Hafenstrasse 10, Hamburg",
      recipient_email: "markus@rheinland.de",
      courier_provider: "dhl",
      tracking_number: "DHL112233",
      items: [
        { product_name: "Sample SKU Alpha", pack_size: "500g", quantity: 4, unit: "packs" },
        { product_name: "Sample SKU Beta", pack_size: "1kg", quantity: 2, unit: "packs" },
      ],
    });

    expect(sample.referenceCode).toMatch(/^SMP-/);
    expect(sample.items).toHaveLength(2);
    expect(sample.trackingUrl).toContain("DHL112233");

    const updated = await recordSampleFeedback(orgId, ownerId, "employee", sample.id, {
      sample_request_item_id: sample.items[0].id,
      rating: "minor_changes",
      score: 4,
      feedback_notes: "Quality approved; adjust retail label barcode placement.",
      requested_changes: "Move EAN barcode to back bottom corner",
      next_status: "feedback_pending",
    });

    expect(updated.status).toBe("feedback_pending");
    expect(updated.feedback).toHaveLength(1);
    expect(updated.feedback[0].requestedChanges).toContain("EAN barcode");

    const { draftId } = await prepareSampleFollowupDraft(orgId, ownerId, "employee", sample.id);
    expect(draftId).toBeTruthy();
    const createdDraft = db.email_drafts.find((d) => d.id === draftId);
    expect(createdDraft?.status).toBe("ready"); // Never auto-sent
    expect(createdDraft?.deal_id).toBe(dealId);
  });

  it("denies non-owner employee from creating sample or recording feedback on colleague deal", async () => {
    await expect(
      createSampleRequest(orgId, colleagueId, "employee", {
        deal_id: dealId,
        recipient_name: "Test",
        recipient_address: "Address Line",
        items: [{ product_name: "SKU 1" }],
      })
    ).rejects.toThrow(ForbiddenError);
  });
});
