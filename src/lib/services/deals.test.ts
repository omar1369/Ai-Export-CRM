import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  listDeals,
  getPipelineBoard,
  getDealById,
  createDeal,
  updateDeal,
  changeDealStage,
  deleteDeal,
} from "./deals";
import { DEAL_STAGES, DealStage, STAGE_LABELS } from "@/lib/validation/deal";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockDealsDb {
  deals: Record<string, unknown>[];
  deal_contacts: Record<string, unknown>[];
  deal_stage_history: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
  buyer_requirements: Record<string, unknown>[];
  external_companies: Record<string, unknown>[];
  profiles: Record<string, unknown>[];
}

const db: MockDealsDb = {
  deals: [],
  deal_contacts: [],
  deal_stage_history: [],
  tasks: [],
  buyer_requirements: [],
  external_companies: [],
  profiles: [],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn((table: keyof MockDealsDb) => ({
      select: vi.fn(() => ({
        eq: vi.fn((col1: string, val1: unknown) => {
          const filtered = db[table].filter((r) => r[col1] === val1);
          return {
            eq: vi.fn((col2: string, val2: unknown) => {
              const further = filtered.filter((r) => r[col2] === val2);
              return {
                single: vi.fn(() => {
                  const item = further[0];
                  return Promise.resolve({
                    data: item || null,
                    error: item ? null : { message: "Not found" },
                  });
                }),
                order: vi.fn(() => {
                  const res = {
                    data: further,
                    count: further.length,
                    order: vi.fn(() => ({
                      ...res,
                      then: (resolve: (val: unknown) => void) => resolve({ data: further, error: null }),
                      range: vi.fn((start: number, end: number) =>
                        Promise.resolve({
                          data: further.slice(start, end + 1),
                          count: further.length,
                        })
                      ),
                    })),
                    then: (resolve: (val: unknown) => void) => resolve({ data: further, error: null }),
                    range: vi.fn((start: number, end: number) =>
                      Promise.resolve({
                        data: further.slice(start, end + 1),
                        count: further.length,
                      })
                    ),
                  };
                  return res;
                }),
              };
            }),
            in: vi.fn((inCol: string, inVals: unknown[]) => {
              const inFiltered = filtered.filter((r) => inVals.includes(r[inCol]));
              return {
                order: vi.fn(() =>
                  Promise.resolve({
                    data: inFiltered,
                    count: inFiltered.length,
                  })
                ),
              };
            }),
            ilike: vi.fn((searchCol: string, pattern: string) => {
              const term = pattern.replace(/%/g, "").toLowerCase();
              const searched = filtered.filter((r) =>
                String(r[searchCol] || "")
                  .toLowerCase()
                  .includes(term)
              );
              return {
                order: vi.fn(() => ({
                  order: vi.fn(() => ({
                    range: vi.fn((start: number, end: number) =>
                      Promise.resolve({
                        data: searched.slice(start, end + 1),
                        count: searched.length,
                      })
                    ),
                  })),
                })),
              };
            }),
            order: vi.fn(() => {
              const res = {
                data: filtered,
                count: filtered.length,
                order: vi.fn(() => ({
                  ...res,
                  then: (resolve: (val: unknown) => void) => resolve({ data: filtered, error: null }),
                  range: vi.fn((start: number, end: number) =>
                    Promise.resolve({
                      data: filtered.slice(start, end + 1),
                      count: filtered.length,
                    })
                  ),
                })),
                then: (resolve: (val: unknown) => void) => resolve({ data: filtered, error: null }),
                range: vi.fn((start: number, end: number) =>
                  Promise.resolve({
                    data: filtered.slice(start, end + 1),
                    count: filtered.length,
                  })
                ),
              };
              return res;
            }),
          };
        }),
      })),
      insert: vi.fn((dataToInsert: Record<string, unknown> | Record<string, unknown>[]) => {
        const rows = Array.isArray(dataToInsert) ? dataToInsert : [dataToInsert];
        const insertedRows = rows.map((r, i) => {
          const item = {
            id: r.id || `gen-id-${Date.now()}-${i}`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...r,
          };
          db[table].push(item);
          return item;
        });

        return {
          select: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: insertedRows[0],
                error: null,
              })
            ),
          })),
        };
      }),
      update: vi.fn((updates: Record<string, unknown>) => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          eq: vi.fn((col2: string, val2: unknown) => {
            const item = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
            if (item) {
              Object.assign(item, updates);
            }
            return Promise.resolve({ error: null });
          }),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn((col1: string, val1: unknown) => ({
          eq: vi.fn((col2: string, val2: unknown) => {
            const idx = db[table].findIndex((r) => r[col1] === val1 && r[col2] === val2);
            if (idx >= 0) {
              db[table].splice(idx, 1);
            }
            return Promise.resolve({ error: null });
          }),
        })),
      })),
    })),
  })),
}));

describe("Deals & Pipeline Domain Service (Phase 8)", () => {
  const orgA = "11111111-1111-4111-8111-111111111111";
  const orgB = "22222222-2222-4222-8222-222222222222";
  const emp1 = "33333333-3333-4333-8333-333333333333";
  const emp2 = "44444444-4444-4444-8444-444444444444";
  const mgr = "55555555-5555-4555-8555-555555555555";

  beforeEach(() => {
    db.deals = [
      {
        id: "d-1",
        organization_id: orgA,
        name: "50-Ton Olive Oil Export Contract",
        stage: "new_contact",
        expected_value: 120000,
        currency_code: "USD",
        expected_close_date: "2026-12-15",
        description: "Bulk export to Hamburg distributor",
        lost_reason: null,
        external_company_id: null,
        owner_user_id: emp1,
        created_by: emp1,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        closed_at: null,
      },
      {
        id: "d-2",
        organization_id: orgA,
        name: "Dry Pasta Private Label Deal",
        stage: "negotiation",
        expected_value: 85000,
        currency_code: "EUR",
        expected_close_date: "2026-11-30",
        description: "Retail chain in Riyadh",
        lost_reason: null,
        external_company_id: null,
        owner_user_id: emp2,
        created_by: emp2,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        closed_at: null,
      },
      {
        id: "d-org-b",
        organization_id: orgB,
        name: "Competitor Tenant Deal",
        stage: "qualified",
        expected_value: 500000,
        currency_code: "USD",
        expected_close_date: "2027-01-01",
        description: "Private data for Org B",
        lost_reason: null,
        external_company_id: null,
        owner_user_id: "user-b",
        created_by: "user-b",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        closed_at: null,
      },
    ];

    db.deal_contacts = [
      {
        organization_id: orgA,
        deal_id: "d-1",
        contact_id: "c-1",
        relationship_label: "primary_contact",
      },
    ];

    db.deal_stage_history = [
      {
        id: "hist-1",
        organization_id: orgA,
        deal_id: "d-1",
        previous_stage: null,
        new_stage: "new_contact",
        changed_by: emp1,
        reason: "Deal created",
        created_at: new Date().toISOString(),
      },
    ];

    db.tasks = [];
    db.buyer_requirements = [];
  });

  // 1. Seven Approved Stages Order Verification
  it("enforces the seven approved stages in exact sequential order", () => {
    expect(DEAL_STAGES).toEqual([
      "new_contact",
      "qualified",
      "quotation_requested",
      "quotation_sent",
      "negotiation",
      "won",
      "lost",
    ]);

    expect(STAGE_LABELS.new_contact).toBe("New Contact");
    expect(STAGE_LABELS.qualified).toBe("Qualified");
    expect(STAGE_LABELS.quotation_requested).toBe("Quotation Requested");
    expect(STAGE_LABELS.quotation_sent).toBe("Quotation Sent");
    expect(STAGE_LABELS.negotiation).toBe("Negotiation");
    expect(STAGE_LABELS.won).toBe("Won");
    expect(STAGE_LABELS.lost).toBe("Lost");
  });

  // 1b. List Deals with Filtering
  it("lists deals scoped to organization and supports stage filtering", async () => {
    const res = await listDeals(orgA);
    expect(res.deals).toHaveLength(2);
    expect(res.total).toBe(2);

    const newContactStage: DealStage = "new_contact";
    const filtered = await listDeals(orgA, { stage: newContactStage });
    expect(filtered.deals).toHaveLength(1);
    expect(filtered.deals[0].stage).toBe("new_contact");
  });

  // 2. Pipeline Board Aggregation
  it("groups pipeline deals into all 7 approved stages even if 0 deals exist", async () => {
    const board = await getPipelineBoard(orgA);

    expect(board.totalDeals).toBe(2);
    // 120,000 + 85,000 = 205,000
    expect(board.totalValue).toBe(205000);

    for (const stage of DEAL_STAGES) {
      expect(board.stages[stage]).toBeDefined();
      expect(board.stages[stage].stage).toBe(stage);
      expect(board.stages[stage].label).toBe(STAGE_LABELS[stage]);
    }

    expect(board.stages.new_contact.count).toBe(1);
    expect(board.stages.negotiation.count).toBe(1);
    expect(board.stages.won.count).toBe(0);
    expect(board.stages.lost.count).toBe(0);
  });

  // 3. Deal Creation & Initial Audit Record
  it("creates a deal and writes the initial stage record to append-only history", async () => {
    const newDeal = await createDeal(orgA, emp1, "employee", {
      name: "Frozen Berries Supply Agreement",
      stage: "qualified",
      expected_value: 60000,
      currency_code: "USD",
      expected_close_date: "2026-12-31",
      description: "Direct to supermarket chain",
    });

    expect(newDeal.name).toBe("Frozen Berries Supply Agreement");
    expect(newDeal.stage).toBe("qualified");
    expect(newDeal.ownerUserId).toBe(emp1);

    // Verify initial audit log created
    const history = db.deal_stage_history.filter((h) => h.deal_id === newDeal.id);
    expect(history).toHaveLength(1);
    expect(history[0].previous_stage).toBeNull();
    expect(history[0].new_stage).toBe("qualified");
    expect(history[0].changed_by).toBe(emp1);
    expect(history[0].reason).toBe("Deal created");
  });

  // 4. Manual Stage Transition & Audit Trail
  it("manually transitions deal stage, appends actor audit record, and timestamp", async () => {
    const transitioned = await changeDealStage(orgA, emp1, "employee", "d-1", {
      new_stage: "quotation_requested",
      reason: "Buyer formally requested proforma invoice and lab specs",
    });

    expect(transitioned.stage).toBe("quotation_requested");

    // Verify audit record in deal_stage_history
    const historyEntry = db.deal_stage_history.find(
      (h) => h.deal_id === "d-1" && h.new_stage === "quotation_requested"
    );
    expect(historyEntry).toBeDefined();
    expect(historyEntry?.previous_stage).toBe("new_contact");
    expect(historyEntry?.changed_by).toBe(emp1);
    expect(historyEntry?.reason).toBe("Buyer formally requested proforma invoice and lab specs");
  });

  // 5. Won and Lost Outcome Handling
  it("transitioning to won records closed_at timestamp", async () => {
    const wonDeal = await changeDealStage(orgA, emp1, "employee", "d-1", {
      new_stage: "won",
      reason: "Contract executed and deposit wire received",
    });

    expect(wonDeal.stage).toBe("won");
    expect(wonDeal.closedAt).toBeDefined();
  });

  it("transitioning to lost records closed_at and lost_reason", async () => {
    const lostDeal = await changeDealStage(orgA, emp1, "employee", "d-1", {
      new_stage: "lost",
      reason: "Target price was 15% below our raw material cost",
      lost_reason: "Price gap insurmountable",
    });

    expect(lostDeal.stage).toBe("lost");
    expect(lostDeal.closedAt).toBeDefined();
    expect(lostDeal.lostReason).toBe("Price gap insurmountable");
  });

  it("moving back from lost to active stage clears closed_at and lost_reason", async () => {
    // First mark as lost
    await changeDealStage(orgA, emp1, "employee", "d-1", {
      new_stage: "lost",
      lost_reason: "Price issue",
    });

    // Reopen to negotiation
    const reopened = await changeDealStage(orgA, emp1, "employee", "d-1", {
      new_stage: "negotiation",
      reason: "Buyer agreed to renegotiate volume discount",
    });

    expect(reopened.stage).toBe("negotiation");
    expect(reopened.closedAt).toBeNull();
    expect(reopened.lostReason).toBeNull();
  });

  // 6. Role Authorization & Ownership Checks
  it("employee can edit deal assigned to self", async () => {
    const updated = await updateDeal(orgA, emp1, "employee", "d-1", {
      expected_value: 135000,
      description: "Updated quantity to 60 tons",
    });

    expect(updated.expectedValue).toBe(135000);
    expect(updated.description).toBe("Updated quantity to 60 tons");
  });

  it("employee is DENIED from editing a colleague's deal", async () => {
    // d-2 belongs to emp2; emp1 attempts to modify it
    await expect(
      updateDeal(orgA, emp1, "employee", "d-2", {
        name: "Unauthorized deal change",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("employee is DENIED from changing stage on a colleague's deal", async () => {
    // d-2 belongs to emp2; emp1 attempts to move stage
    await expect(
      changeDealStage(orgA, emp1, "employee", "d-2", {
        new_stage: "won",
        reason: "Fake win",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("employee is DENIED from reassigning deal owner to another user if not creator", async () => {
    // Add a deal created by mgr, assigned to emp1
    db.deals.push({
      id: "d-mgr-created",
      organization_id: orgA,
      name: "Deal Created By Manager",
      stage: "new_contact",
      expected_value: 40000,
      currency_code: "USD",
      expected_close_date: "2026-12-20",
      description: "Assigned to emp1 by manager",
      lost_reason: null,
      external_company_id: null,
      owner_user_id: emp1,
      created_by: mgr,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      closed_at: null,
    });

    await expect(
      updateDeal(orgA, emp1, "employee", "d-mgr-created", {
        owner_user_id: emp2,
      })
    ).rejects.toThrow("Only managers or the deal creator can reassign this deal");
  });

  it("manager can update, move stage, and reassign ANY deal in the organization", async () => {
    const updated = await updateDeal(orgA, mgr, "manager", "d-2", {
      owner_user_id: emp1,
      expected_value: 90000,
    });

    expect(updated.ownerUserId).toBe(emp1);
    expect(updated.expectedValue).toBe(90000);

    const moved = await changeDealStage(orgA, mgr, "manager", "d-2", {
      new_stage: "won",
      reason: "Manager closed the contract terms",
    });
    expect(moved.stage).toBe("won");
  });

  // 7. Cross-Tenant Denial
  it("cross-tenant denial: cannot view or modify deals belonging to another organization", async () => {
    // Attempting to get deal in Org B using Org A context
    await expect(getDealById(orgA, "d-org-b")).rejects.toThrow("Deal not found or inaccessible");

    // Attempting to modify deal in Org B using Org A context
    await expect(
      updateDeal(orgA, emp1, "employee", "d-org-b", {
        name: "Cross-tenant intrusion attempt",
      })
    ).rejects.toThrow("Deal not found or inaccessible");

    // Attempting to move stage in Org B using Org A context
    await expect(
      changeDealStage(orgA, emp1, "employee", "d-org-b", {
        new_stage: "won",
      })
    ).rejects.toThrow("Deal not found or inaccessible");
  });

  // 8. Deletion Permissions
  it("employee can delete deal owned by self; denied on colleague's deal", async () => {
    // emp1 denied on d-2
    await expect(deleteDeal(orgA, emp1, "employee", "d-2")).rejects.toThrow(ForbiddenError);

    // emp1 allowed on d-1
    await deleteDeal(orgA, emp1, "employee", "d-1");
    expect(db.deals.find((d) => d.id === "d-1")).toBeUndefined();
  });

  it("manager can delete any deal in the organization", async () => {
    await deleteDeal(orgA, mgr, "manager", "d-2");
    expect(db.deals.find((d) => d.id === "d-2")).toBeUndefined();
  });
});
