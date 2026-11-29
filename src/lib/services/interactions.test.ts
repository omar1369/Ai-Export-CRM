import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listInteractions,
  updateInteractionNotes,
  updateBuyerRequirement,
} from "./interactions";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockInteractionDb {
  interactions: Record<string, unknown>[];
  buyer_requirements: Record<string, unknown>[];
  attachments: Record<string, unknown>[];
}

const db: MockInteractionDb = {
  interactions: [],
  buyer_requirements: [],
  attachments: [],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn((table: keyof MockInteractionDb) => ({
      select: vi.fn(() => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          order: vi.fn(() => ({
            range: vi.fn((start: number, end: number) => {
              const filtered = db[table].filter((r) => r[col1] === val1);
              return Promise.resolve({
                data: filtered.slice(start, end + 1),
                count: filtered.length,
              });
            }),
          })),
          eq: vi.fn((col2: string, val2: unknown) => ({
            maybeSingle: vi.fn(() => {
              const item = db[table].find(
                (r) => r[col1] === val1 && r[col2] === val2
              );
              return Promise.resolve({ data: item || null, error: null });
            }),
            single: vi.fn(() => {
              const item = db[table].find(
                (r) => r[col1] === val1 && r[col2] === val2
              );
              return Promise.resolve({
                data: item || null,
                error: item ? null : { message: "Not found" },
              });
            }),
          })),
        })),
      })),
      update: vi.fn((updates: Record<string, unknown>) => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          eq: vi.fn((col2: string, val2: unknown) => {
            const found = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
            if (found) {
              Object.assign(found, updates);
            }
            return Promise.resolve({ error: null });
          }),
        })),
      })),
    })),
  })),
}));

describe("Interactions Service & Evidence Separation", () => {
  const orgId = "org-111";
  const authorUserId = "user-author";
  const otherUserId = "user-other";
  const managerUserId = "user-manager";

  beforeEach(() => {
    db.interactions = [
      {
        id: "int-1",
        organization_id: orgId,
        contact_id: "contact-1",
        type: "exhibition_meeting",
        occurred_at: new Date().toISOString(),
        original_notes: "Raw note: Met Tariq at booth. Needs 500g pasta.",
        ai_summary: "AI Summary: Discussed trial shipment of 500g pasta.",
        created_by: authorUserId,
      },
    ];
    db.buyer_requirements = [
      {
        id: "req-1",
        organization_id: orgId,
        interaction_id: "int-1",
        contact_id: "contact-1",
        product_name: "500g Pasta",
        quantity_value: 2,
        quantity_unit: "FCL",
      },
    ];
    db.attachments = [];
  });

  it("lists interactions and preserves raw notes separate from AI summaries", async () => {
    const res = await listInteractions(orgId);
    expect(res.interactions).toHaveLength(1);
    expect(res.interactions[0].originalNotes).toBe(
      "Raw note: Met Tariq at booth. Needs 500g pasta."
    );
    expect(res.interactions[0].aiSummary).toBe(
      "AI Summary: Discussed trial shipment of 500g pasta."
    );
  });

  it("author can update their own meeting notes", async () => {
    await updateInteractionNotes(
      orgId,
      authorUserId,
      "employee",
      "int-1",
      "Raw note updated: Confirmed 2x 40ft FCL."
    );

    const int = db.interactions.find((i) => i.id === "int-1");
    expect(int?.original_notes).toBe("Raw note updated: Confirmed 2x 40ft FCL.");
  });

  it("denies non-author employee from editing another employee's meeting notes", async () => {
    await expect(
      updateInteractionNotes(
        orgId,
        otherUserId,
        "employee",
        "int-1",
        "Unauthorized overwrite attempt"
      )
    ).rejects.toThrow(ForbiddenError);
  });

  it("allows manager to update notes of any team meeting", async () => {
    await updateInteractionNotes(
      orgId,
      managerUserId,
      "manager",
      "int-1",
      "Manager amended notes."
    );

    const int = db.interactions.find((i) => i.id === "int-1");
    expect(int?.original_notes).toBe("Manager amended notes.");
  });

  it("updates buyer requirements specifications", async () => {
    await updateBuyerRequirement(orgId, "req-1", {
      packaging: "500g pillow pack, 24 units/carton",
      targetPriceValue: 12.0,
      targetPriceCurrency: "USD",
    });

    const req = db.buyer_requirements.find((r) => r.id === "req-1");
    expect(req?.packaging).toBe("500g pillow pack, 24 units/carton");
    expect(req?.target_price_value).toBe(12.0);
    expect(req?.target_price_currency).toBe("USD");
  });
});
