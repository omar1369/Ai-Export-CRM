import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  filterSafeKnowledgeForBuyerAi,
  createKnowledgeItem,
  updateKnowledgeItem,
  transitionKnowledgeStatus,
  KnowledgeItemRecord,
} from "./knowledge";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockKnowledgeDb {
  knowledge_items: Record<string, unknown>[];
  knowledge_versions: Record<string, unknown>[];
}

const db: MockKnowledgeDb = {
  knowledge_items: [],
  knowledge_versions: [],
};

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockKnowledgeDb) => ({
    select: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => {
        let filtered = db[table].filter((r) => r[col1] === val1);
        const chain = {
          eq: vi.fn((col2: string, val2: unknown) => {
            filtered = filtered.filter((r) => r[col2] === val2);
            return chain;
          }),
          order: vi.fn(() => Promise.resolve({ data: filtered, error: null })),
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
      const row = Array.isArray(rows) ? rows[0] : rows;
      const newRecord = {
        id: `${table}-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...row,
      };
      db[table].push(newRecord);
      return {
        select: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: newRecord, error: null })),
        })),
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
    delete: vi.fn(() => ({
      eq: vi.fn((col1: string, val1: unknown) => ({
        eq: vi.fn((col2: string, val2: unknown) => {
          const idx = db[table].findIndex((r) => r[col1] === val1 && r[col2] === val2);
          if (idx >= 0) db[table].splice(idx, 1);
          return Promise.resolve({ error: null });
        }),
      })),
    })),
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("Knowledge Library Service & AI Grounding Boundaries (M0)", () => {
  const orgId = "org-m0-1111";
  const empUserId = "user-emp-1111";
  const mgrUserId = "user-mgr-2222";

  beforeEach(() => {
    db.knowledge_items = [];
    db.knowledge_versions = [];
  });

  it("filterSafeKnowledgeForBuyerAi includes ONLY approved, buyer_safe, non-expired items", () => {
    const now = new Date("2026-12-03T12:00:00Z");
    const baseItem = {
      organizationId: orgId,
      ownerUserId: mgrUserId,
      ownerName: "Manager",
      approvedBy: mgrUserId,
      approvedByName: "Manager",
      approvedAt: "2026-12-01T12:00:00Z",
      reviewDueAt: null,
      isExpired: false,
      isExpiringSoon: false,
      isReviewDue: false,
      createdBy: mgrUserId,
      createdAt: "2026-12-01T12:00:00Z",
      updatedAt: "2026-12-01T12:00:00Z",
      currentVersion: 1,
      skuCode: null,
    };

    const candidates: KnowledgeItemRecord[] = [
      {
        ...baseItem,
        id: "k-approved-safe",
        title: "ISO 22000 Certificate",
        category: "certificate",
        visibility: "buyer_safe",
        approvalStatus: "approved",
        content: "Valid through 2028.",
        expiresAt: "2028-01-01T00:00:00Z",
      },
      {
        ...baseItem,
        id: "k-internal-only",
        title: "Minimum Floor Price Rule",
        category: "internal_guidance",
        visibility: "internal_only",
        approvalStatus: "approved",
        content: "Never quote below $920/MT.",
        expiresAt: null,
      },
      {
        ...baseItem,
        id: "k-draft",
        title: "Unapproved Packaging Spec",
        category: "product_spec",
        visibility: "buyer_safe",
        approvalStatus: "draft",
        content: "Draft spec not yet approved.",
        expiresAt: null,
      },
      {
        ...baseItem,
        id: "k-retired",
        title: "Old 2024 Brochure",
        category: "buyer_material",
        visibility: "buyer_safe",
        approvalStatus: "retired",
        content: "Retired catalog.",
        expiresAt: null,
      },
      {
        ...baseItem,
        id: "k-expired",
        title: "Expired Halal Certificate 2025",
        category: "certificate",
        visibility: "buyer_safe",
        approvalStatus: "approved",
        content: "Expired certificate.",
        expiresAt: "2026-11-01T00:00:00Z",
      },
    ];

    const filtered = filterSafeKnowledgeForBuyerAi(candidates, now);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe("k-approved-safe");
  });

  it("denies employees from immediately publishing approved knowledge or approving drafts", async () => {
    await expect(
      createKnowledgeItem(orgId, empUserId, "employee", {
        title: "500g Export Carton Spec",
        category: "product_spec",
        visibility: "buyer_safe",
        content: "20 packs x 500g per master carton",
        publish_immediately: true,
      })
    ).rejects.toThrow(ForbiddenError);

    const draft = await createKnowledgeItem(orgId, empUserId, "employee", {
      title: "500g Export Carton Spec",
      category: "product_spec",
      visibility: "buyer_safe",
      content: "20 packs x 500g per master carton",
      publish_immediately: false,
    });

    expect(draft.approvalStatus).toBe("draft");
    expect(draft.versions).toHaveLength(1);

    await expect(
      transitionKnowledgeStatus(orgId, empUserId, "employee", draft.id, "approve")
    ).rejects.toThrow(ForbiddenError);
  });

  it("forces internal_guidance items to internal_only visibility and versions approved edits back to draft", async () => {
    const guidance = await createKnowledgeItem(orgId, mgrUserId, "manager", {
      title: "Internal Discount Escalation Policy",
      category: "internal_guidance",
      visibility: "buyer_safe", // Attempted buyer_safe on internal_guidance
      content: "Discounts above 10% require manager signoff.",
      publish_immediately: true,
    });

    expect(guidance.visibility).toBe("internal_only");
    expect(guidance.approvalStatus).toBe("approved");
    expect(guidance.currentVersion).toBe(1);

    const updated = await updateKnowledgeItem(orgId, mgrUserId, "manager", guidance.id, {
      content: "Discounts above 8% require manager signoff.",
      change_notes: "Tightened cap to 8%",
    });

    expect(updated.currentVersion).toBe(2);
    expect(updated.approvalStatus).toBe("draft");
    expect(updated.versions).toHaveLength(2);
  });
});
