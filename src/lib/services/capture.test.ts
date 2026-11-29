import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  saveCaptureDraft,
  uploadCardImage,
  runCaptureExtraction,
  checkDuplicateContacts,
  approveCaptureProposal,
  rejectCaptureProposal,
} from "./capture";
import { ApproveProposalInput } from "@/lib/ai/schemas";

// In-memory mock database state
interface MockDb {
  ai_proposals: Record<string, unknown>[];
  attachments: Record<string, unknown>[];
  external_companies: Record<string, unknown>[];
  contacts: Record<string, unknown>[];
  interactions: Record<string, unknown>[];
  buyer_requirements: Record<string, unknown>[];
  tasks: Record<string, unknown>[];
}

const db: MockDb = {
  ai_proposals: [],
  attachments: [],
  external_companies: [],
  contacts: [],
  interactions: [],
  buyer_requirements: [],
  tasks: [],
};

// Mock Supabase Server Client
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn(() => Promise.resolve({ error: null })),
        createSignedUrl: vi.fn((path: string) =>
          Promise.resolve({ data: { signedUrl: `https://storage.supabase.co/${path}?token=mock` } })
        ),
      })),
    },
    from: vi.fn((table: keyof MockDb) => {
      return {
        insert: vi.fn((record: Record<string, unknown>) => {
          const id = (record.id as string) || `mock-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const inserted = { ...record, id, created_at: new Date().toISOString() };
          db[table].push(inserted);
          return {
            select: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({ data: inserted, error: null })),
            })),
          };
        }),
        select: vi.fn(() => ({
          eq: vi.fn((col1: string, val1: unknown) => ({
            eq: vi.fn((col2: string, val2: unknown) => ({
              single: vi.fn(() => {
                const found = db[table].find(
                  (r) => r[col1] === val1 && r[col2] === val2
                );
                return Promise.resolve({
                  data: found || null,
                  error: found ? null : { message: "Not found" },
                });
              }),
            })),
            ilike: vi.fn((col2: string, pattern: string) => ({
              is: vi.fn(() => ({
                limit: vi.fn(() => {
                  const cleaned = pattern.replace(/%/g, "").toLowerCase();
                  const matches = db[table].filter((r) => {
                    const fieldVal = String(r[col2] || "").toLowerCase();
                    return r[col1] === val1 && fieldVal.includes(cleaned);
                  });
                  return Promise.resolve({ data: matches });
                }),
                maybeSingle: vi.fn(() => {
                  const cleaned = pattern.replace(/%/g, "").toLowerCase();
                  const found = db[table].find(
                    (r) => r[col1] === val1 && String(r[col2] || "").toLowerCase() === cleaned
                  );
                  return Promise.resolve({ data: found || null });
                }),
              })),
            })),
            is: vi.fn(() => ({
              limit: vi.fn(() => Promise.resolve({ data: [] })),
            })),
            single: vi.fn(() => {
              const found = db[table].find((r) => r[col1] === val1);
              return Promise.resolve({
                data: found || null,
                error: found ? null : { message: "Not found" },
              });
            }),
          })),
        })),
        update: vi.fn((updates: Record<string, unknown>) => ({
          eq: vi.fn((col1: string, val1: unknown) => ({
            eq: vi.fn((col2: string, val2: unknown) => {
              const found = db[table].find((r) => r[col1] === val1 && r[col2] === val2);
              if (found) {
                Object.assign(found, updates);
              }
              return {
                select: vi.fn(() => ({
                  single: vi.fn(() => Promise.resolve({ data: found, error: null })),
                })),
              };
            }),
          })),
        })),
      };
    }),
  })),
}));

describe("Capture Service Workflows", () => {
  const orgId = "11111111-1111-1111-1111-111111111111";
  const userId = "22222222-2222-2222-2222-222222222222";

  beforeEach(() => {
    db.ai_proposals = [];
    db.attachments = [];
    db.external_companies = [];
    db.contacts = [];
    db.interactions = [];
    db.buyer_requirements = [];
    db.tasks = [];
  });

  it("uploads a valid card image with magic byte verification", async () => {
    // Valid JPEG header
    const validJpegBuffer = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

    const result = await uploadCardImage(orgId, userId, validJpegBuffer, "card.jpg", "image/jpeg");
    expect(result.attachmentId).toBeDefined();
    expect(result.storagePath).toContain(orgId);
    expect(db.attachments).toHaveLength(1);
    expect(db.attachments[0].mime_type).toBe("image/jpeg");
  });

  it("saves capture draft and preserves raw notes", async () => {
    const draftRes = await saveCaptureDraft(orgId, userId, {
      originalNotes: "Met with Tariq at Gulfood. Needs 2 containers 500g pasta.",
      exhibitionName: "Gulfood 2026",
    });

    expect(draftRes.proposalId).toBeDefined();
    expect(db.ai_proposals).toHaveLength(1);
    expect(db.ai_proposals[0].status).toBe("draft");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((db.ai_proposals[0].raw_input as any).original_notes).toContain("Tariq");
  });

  it("runs AI extraction, produces structured proposal and allows retry on existing draft", async () => {
    // Initial draft
    const draft = await saveCaptureDraft(orgId, userId, {
      originalNotes: "Looking for private label spaghetti, 2 containers monthly.",
      exhibitionName: "Gulfood 2026",
    });

    const extractRes = await runCaptureExtraction(orgId, userId, {
      proposalId: draft.proposalId,
      originalNotes: "Looking for private label spaghetti, 2 containers monthly.",
      exhibitionContext: { name: "Gulfood 2026" },
    });

    expect(extractRes.proposalId).toBe(draft.proposalId);
    expect(extractRes.proposal.schema_version).toBe("1.0.0");
    expect(extractRes.proposal.meeting).toBeDefined();

    const proposalInDb = db.ai_proposals.find((p) => p.id === draft.proposalId);
    expect(proposalInDb?.status).toBe("pending_review");
  });

  it("checks for duplicate contacts without modifying or auto-merging records", async () => {
    // Seed existing contact
    db.contacts.push({
      id: "contact-existing-1",
      organization_id: orgId,
      full_name: "Ahmed Al-Mansoor",
      email: "ahmed@almansoor.ae",
      phone: "+971501234567",
      external_companies: { name: "Al-Mansoor Trading" },
      archived_at: null,
    });

    const matches = await checkDuplicateContacts(orgId, {
      email: "ahmed@almansoor.ae",
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].fullName).toBe("Ahmed Al-Mansoor");
    expect(matches[0].matchReason).toContain("Exact email match");
    // Verify no side-effects on database
    expect(db.contacts).toHaveLength(1);
  });

  it("approves proposal, creates company, contact, interaction, requirements, and user-selected tasks", async () => {
    // Seed pending proposal
    const proposalId = "prop-123";
    db.ai_proposals.push({
      id: proposalId,
      organization_id: orgId,
      created_by: userId,
      status: "pending_review",
      attachment_id: null,
    });

    const approvalInput: ApproveProposalInput = {
      contact_mode: "create_new",
      contact: {
        full_name: "Omar Farooq",
        job_title: "Import Manager",
        email: "omar@farooq-trading.com",
        phone: "+971 55 987 6543",
        country_code: "AE",
        city: "Dubai",
        lead_source: "exhibition",
        exhibition_name: "Gulfood 2026",
      },
      company: {
        name: "Farooq Global Trading",
        country_code: "AE",
        city: "Dubai",
      },
      interaction: {
        type: "exhibition_meeting",
        original_notes: "Very interested in 500g spaghetti trial.",
        ai_summary: "Meeting recap: Discussed 500g spaghetti trial.",
      },
      buyer_requirements: {
        product_name: "500g Durum Spaghetti",
        quantity_value: 2,
        quantity_unit: "40ft FCL",
        private_label: true,
      },
      approved_tasks: [
        {
          title: "Send CIF Jebel Ali quotation",
          priority: "high",
        },
      ],
    };

    const result = await approveCaptureProposal(
      orgId,
      userId,
      "employee",
      proposalId,
      approvalInput
    );

    expect(result.contactId).toBeDefined();
    expect(result.interactionId).toBeDefined();

    // Verify company created
    expect(db.external_companies).toHaveLength(1);
    expect(db.external_companies[0].name).toBe("Farooq Global Trading");

    // Verify contact created with Option B self-assignment
    expect(db.contacts).toHaveLength(1);
    expect(db.contacts[0].full_name).toBe("Omar Farooq");
    expect(db.contacts[0].assigned_to).toBe(userId);

    // Verify interaction created with original raw notes
    expect(db.interactions).toHaveLength(1);
    expect(db.interactions[0].original_notes).toBe("Very interested in 500g spaghetti trial.");

    // Verify buyer requirements created
    expect(db.buyer_requirements).toHaveLength(1);
    expect(db.buyer_requirements[0].product_name).toBe("500g Durum Spaghetti");

    // Verify only approved tasks created
    expect(db.tasks).toHaveLength(1);
    expect(db.tasks[0].title).toBe("Send CIF Jebel Ali quotation");

    // Verify proposal status updated to approved
    const propInDb = db.ai_proposals.find((p) => p.id === proposalId);
    expect(propInDb?.status).toBe("approved");
    expect(propInDb?.approved_by).toBe(userId);
  });

  it("prevents re-approving an already approved proposal (idempotency)", async () => {
    const proposalId = "prop-already-approved";
    db.ai_proposals.push({
      id: proposalId,
      organization_id: orgId,
      status: "approved",
    });

    const approvalInput: ApproveProposalInput = {
      contact_mode: "create_new",
      contact: { full_name: "Test", lead_source: "exhibition" },
      company: { name: "Test Co" },
      interaction: { type: "exhibition_meeting", original_notes: "Notes" },
      approved_tasks: [],
    };

    await expect(
      approveCaptureProposal(orgId, userId, "employee", proposalId, approvalInput)
    ).rejects.toThrow("already been approved");
  });

  it("rejects proposal and updates status to rejected", async () => {
    const proposalId = "prop-to-reject";
    db.ai_proposals.push({
      id: proposalId,
      organization_id: orgId,
      status: "pending_review",
    });

    await rejectCaptureProposal(orgId, userId, proposalId);

    const propInDb = db.ai_proposals.find((p) => p.id === proposalId);
    expect(propInDb?.status).toBe("rejected");
    expect(propInDb?.rejected_by).toBe(userId);
  });
});
