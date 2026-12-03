import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  generateEmailDraft,
  saveEmailDraft,
  markEmailDraftSent,
  recordEmailDraftReply,
  archiveEmailDraft,
  recordWhatsAppDraftAction,
} from "./email-drafts";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockEmailDb {
  email_drafts: Record<string, unknown>[];
  email_draft_versions: Record<string, unknown>[];
  email_activity_events: Record<string, unknown>[];
  contacts: Record<string, unknown>[];
  interactions: Record<string, unknown>[];
  buyer_requirements: Record<string, unknown>[];
}

const db: MockEmailDb = {
  email_drafts: [],
  email_draft_versions: [],
  email_activity_events: [],
  contacts: [],
  interactions: [],
  buyer_requirements: [],
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: vi.fn((table: keyof MockEmailDb) => ({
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
                maybeSingle: vi.fn(() => {
                  const item = further[0];
                  return Promise.resolve({ data: item || null, error: null });
                }),
                order: vi.fn(() => ({
                  order: vi.fn(() => ({
                    limit: vi.fn(() => ({
                      maybeSingle: vi.fn(() => {
                        const item = further[0];
                        return Promise.resolve({ data: item || null, error: null });
                      }),
                    })),
                    range: vi.fn((start: number, end: number) =>
                      Promise.resolve({
                        data: further.slice(start, end + 1),
                        count: further.length,
                      })
                    ),
                  })),
                  limit: vi.fn(() => ({
                    maybeSingle: vi.fn(() => {
                      const item = further[0];
                      return Promise.resolve({ data: item || null, error: null });
                    }),
                  })),
                  range: vi.fn((start: number, end: number) =>
                    Promise.resolve({
                      data: further.slice(start, end + 1),
                      count: further.length,
                    })
                  ),
                })),
              };
            }),
            order: vi.fn(() => ({
              order: vi.fn(() => ({
                range: vi.fn((start: number, end: number) =>
                  Promise.resolve({
                    data: filtered.slice(start, end + 1),
                    count: filtered.length,
                  })
                ),
              })),
              range: vi.fn((start: number, end: number) =>
                Promise.resolve({
                  data: filtered.slice(start, end + 1),
                  count: filtered.length,
                })
              ),
            })),
            single: vi.fn(() => {
              const item = filtered[0];
              return Promise.resolve({
                data: item || null,
                error: item ? null : { message: "Not found" },
              });
            }),
            maybeSingle: vi.fn(() => {
              const item = filtered[0];
              return Promise.resolve({ data: item || null, error: null });
            }),
          };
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

describe("Email Drafts Service & Manual Tracking State Transitions", () => {
  const orgId = "org-2222-2222-2222-222222222222";
  const emp1 = "user-emp1";
  const emp2 = "user-emp2";
  const mgr = "user-mgr";

  beforeEach(() => {
    db.email_drafts = [];
    db.email_draft_versions = [];
    db.email_activity_events = [];
    db.contacts = [
      {
        id: "c-1",
        organization_id: orgId,
        full_name: "Ahmed Al-Mansoor",
        email: "ahmed@uaetrading.ae",
        job_title: "Purchasing Director",
        country_code: "AE",
        exhibition_name: "Gulfood 2026",
        external_companies: { id: "comp-1", name: "Gulf Importers" },
      },
    ];
    db.buyer_requirements = [
      {
        id: "br-1",
        organization_id: orgId,
        contact_id: "c-1",
        product_name: "Pasta 500g",
        packaging: "24x500g carton",
        quantity_value: 5,
        quantity_unit: "containers",
      },
    ];
  });

  it("generates a fact-grounded draft with initial version 1 and audit event", async () => {
    const draft = await generateEmailDraft(orgId, emp1, {
      contactId: "c-1",
      tone: "formal",
    });

    expect(draft.subject).toBeDefined();
    expect(draft.body).toContain("Gulfood 2026");
    expect(draft.version).toBe(1);
    expect(draft.status).toBe("ready");
    expect(draft.antiHallucinationPlaceholders.length).toBeGreaterThan(0);

    // Verify initial version record
    const versions = db.email_draft_versions.filter((v) => v.email_draft_id === draft.id);
    expect(versions).toHaveLength(1);
    expect(versions[0].version_number).toBe(1);

    // Verify initial audit event
    const events = db.email_activity_events.filter((e) => e.email_draft_id === draft.id);
    expect(events).toHaveLength(1);
    expect(events[0].event_type).toBe("created");
  });

  it("saving draft edits increments version (v1 -> v2) and logs edited event", async () => {
    const initial = await generateEmailDraft(orgId, emp1, { contactId: "c-1" });

    const saved = await saveEmailDraft(orgId, emp1, "employee", initial.id, {
      subject: "Customized Subject Line",
      body: "Updated body content with specific CIF terms.",
    });

    expect(saved.version).toBe(2);
    expect(saved.subject).toBe("Customized Subject Line");

    const versions = db.email_draft_versions.filter((v) => v.email_draft_id === initial.id);
    expect(versions).toHaveLength(2);
    expect(versions.map((v) => v.version_number)).toContain(2);

    const editedEvent = db.email_activity_events.find(
      (e) => e.email_draft_id === initial.id && e.event_type === "edited"
    );
    expect(editedEvent).toBeDefined();
  });

  it("explicit manual 'Mark as Sent' transitions status to manually_sent with timestamp", async () => {
    const draft = await generateEmailDraft(orgId, emp1, { contactId: "c-1" });

    const sent = await markEmailDraftSent(orgId, emp1, "employee", draft.id, "Sent via Outlook");
    expect(sent.status).toBe("manually_sent");
    expect(sent.manuallySentAt).toBeDefined();

    const sentEvent = db.email_activity_events.find(
      (e) => e.email_draft_id === draft.id && e.event_type === "manually_marked_sent"
    );
    expect(sentEvent).toBeDefined();
    expect(sentEvent?.notes).toBe("Sent via Outlook");
  });

  it("explicit manual 'Record Reply' transitions status to reply_recorded with notes", async () => {
    const draft = await generateEmailDraft(orgId, emp1, { contactId: "c-1" });
    await markEmailDraftSent(orgId, emp1, "employee", draft.id);

    const replied = await recordEmailDraftReply(
      orgId,
      emp1,
      "employee",
      draft.id,
      "Buyer agreed to 5 containers and requested sample delivery."
    );

    expect(replied.status).toBe("reply_recorded");
    expect(replied.replyRecordedAt).toBeDefined();
    expect(replied.replyNotes).toContain("Buyer agreed to 5 containers");

    const replyEvent = db.email_activity_events.find(
      (e) => e.email_draft_id === draft.id && e.event_type === "manually_recorded_reply"
    );
    expect(replyEvent).toBeDefined();
  });

  it("employee is FORBIDDEN from editing or sending colleague's draft", async () => {
    // Draft created by emp2
    const draft = await generateEmailDraft(orgId, emp2, { contactId: "c-1" });

    // emp1 attempts to edit
    await expect(
      saveEmailDraft(orgId, emp1, "employee", draft.id, {
        subject: "Hacked Subject",
      })
    ).rejects.toThrow(ForbiddenError);

    // emp1 attempts to mark sent
    await expect(
      markEmailDraftSent(orgId, emp1, "employee", draft.id)
    ).rejects.toThrow(ForbiddenError);
  });

  it("manager can edit and mark sent ANY draft in the organization", async () => {
    const draft = await generateEmailDraft(orgId, emp1, { contactId: "c-1" });

    const updated = await saveEmailDraft(orgId, mgr, "manager", draft.id, {
      subject: "Manager Approved Subject",
    });
    expect(updated.subject).toBe("Manager Approved Subject");

    const sent = await markEmailDraftSent(orgId, mgr, "manager", draft.id);
    expect(sent.status).toBe("manually_sent");
  });

  it("archiving soft-deletes the draft and records archived event", async () => {
    const draft = await generateEmailDraft(orgId, emp1, { contactId: "c-1" });
    await archiveEmailDraft(orgId, emp1, "employee", draft.id);

    const archived = db.email_drafts.find((d) => d.id === draft.id);
    expect(archived?.status).toBe("archived");

    const archiveEvent = db.email_activity_events.find(
      (e) => e.email_draft_id === draft.id && e.event_type === "archived"
    );
    expect(archiveEvent).toBeDefined();
  });

  it("supports WhatsApp channel generation, editing, and manual copy/open audit tracking (M0)", async () => {
    const draft = await generateEmailDraft(orgId, emp1, {
      contactId: "c-1",
      channel: "whatsapp",
    });

    expect(draft.channel).toBe("whatsapp");
    expect(draft.whatsappBody).toBeTruthy();

    const edited = await saveEmailDraft(orgId, emp1, "employee", draft.id, {
      channel: "whatsapp",
      recipientPhone: "+971 50 555 1212",
      whatsappBody: "Hello Marcus, please confirm port: [Specify Destination Port].",
    });

    expect(edited.recipientPhone).toBe("+971 50 555 1212");
    expect(edited.whatsappBody).toContain("[Specify Destination Port]");

    await recordWhatsAppDraftAction(
      orgId,
      emp1,
      "employee",
      draft.id,
      "whatsapp_copied"
    );
    const waEvent = db.email_activity_events.find(
      (e) => e.email_draft_id === draft.id && e.event_type === "whatsapp_copied"
    );
    expect(waEvent).toBeDefined();
  });
});
