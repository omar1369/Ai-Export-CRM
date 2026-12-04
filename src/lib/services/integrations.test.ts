import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  decryptOAuthToken,
  encryptOAuthToken,
} from "@/lib/integrations/token-crypto";
import { filterMessagesByContactAllowlist } from "@/lib/integrations/inbox-providers";
import {
  getTenantIntegrationsOverview,
  setOrganizationEmailProvider,
  syncUserAllowlistedInbox,
  updateSourceOfTruthMapping,
} from "./integrations";
import { ForbiddenError } from "@/lib/auth/authorization";

interface MockIntegrationsDb {
  organization_settings: Record<string, unknown>[];
  tenant_email_connections: Record<string, unknown>[];
  tenant_source_of_truth_mappings: Record<string, unknown>[];
  contacts: Record<string, unknown>[];
  synced_email_messages: Record<string, unknown>[];
}

const db: MockIntegrationsDb = {
  organization_settings: [],
  tenant_email_connections: [],
  tenant_source_of_truth_mappings: [],
  contacts: [],
  synced_email_messages: [],
};

function makeQuery(table: keyof MockIntegrationsDb) {
  const filters: Array<(row: Record<string, unknown>) => boolean> = [];
  let headCount = false;

  const getFiltered = () => db[table].filter((r) => filters.every((f) => f(r)));

  const builder = {
    select: vi.fn((_cols?: string, opts?: { count?: string; head?: boolean }) => {
      if (opts?.head) headCount = true;
      return builder;
    }),
    eq: vi.fn((col: string, val: unknown) => {
      filters.push((r) => r[col] === val);
      return builder;
    }),
    not: vi.fn((col: string, op: string, val: unknown) => {
      if (op === "is" && val === null) {
        filters.push((r) => r[col] !== null && r[col] !== undefined);
      }
      return builder;
    }),
    is: vi.fn((col: string, val: unknown) => {
      filters.push((r) => (r[col] ?? null) === val);
      return builder;
    }),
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
    then: (resolve: (val: unknown) => void) => {
      const rows = getFiltered();
      resolve(
        headCount
          ? { data: null, count: rows.length, error: null }
          : { data: rows, error: null }
      );
    },
  };

  return builder;
}

const createMockSupabase = () => ({
  from: vi.fn((table: keyof MockIntegrationsDb) => ({
    select: vi.fn((cols?: string, opts?: { count?: string; head?: boolean }) =>
      makeQuery(table).select(cols, opts)
    ),
    upsert: vi.fn((row: Record<string, unknown>) => {
      db[table].push({
        id: `${table}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
        ...row,
      });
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
  })),
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}));

describe("Track B2-2: Token Crypto, Contact-Allowlist Sync & Tenant Governance", () => {
  beforeEach(() => {
    db.organization_settings = [
      {
        organization_id: "org-1",
        feature_flags: { active_email_provider: "gmail" },
      },
    ];
    db.tenant_email_connections = [
      {
        id: "conn-1",
        organization_id: "org-1",
        user_id: "rep-1",
        provider: "gmail",
        account_email: "rep@exporter.com",
        encrypted_access_token: encryptOAuthToken("ya29.secret_live_token"),
        sync_mode: "allowlist_contacts_only",
        status: "connected",
      },
    ];
    db.tenant_source_of_truth_mappings = [];
    db.contacts = [
      {
        id: "contact-allowlisted",
        organization_id: "org-1",
        email: "buyer@eurofoods.eu",
        archived_at: null,
      },
    ];
    db.synced_email_messages = [];
    vi.clearAllMocks();
  });

  it("encrypts and decrypts OAuth tokens via AES-256-GCM and rejects tampered ciphertext", () => {
    const rawToken = "ya29.pilot_oauth_access_token_12345";
    const encrypted = encryptOAuthToken(rawToken);
    expect(encrypted).not.toContain(rawToken);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptOAuthToken(encrypted)).toBe(rawToken);

    const tampered = `${encrypted.slice(0, -4)}AAAA`;
    expect(() => decryptOAuthToken(tampered)).toThrow();
  });

  it("enforces strict contact-allowlist privacy so personal/non-contact mail never enters CRM", async () => {
    const rawBatch = [
      {
        externalMessageId: "msg-buyer-in",
        threadId: "thr-1",
        senderEmail: '"Helena Buyer" <buyer@eurofoods.eu>',
        recipientEmail: "rep@exporter.com",
        subject: "RFQ Quotation Follow-up",
        snippet: "Please confirm CIF Rotterdam pallet count.",
        occurredAt: "2026-12-04T10:00:00Z",
      },
      {
        externalMessageId: "msg-personal-bank",
        threadId: "thr-2",
        senderEmail: "alerts@personal-bank.example",
        recipientEmail: "rep@exporter.com",
        subject: "Private Personal Statement",
        snippet: "Confidential private banking alert",
        occurredAt: "2026-12-04T11:00:00Z",
      },
      {
        externalMessageId: "msg-hr-internal",
        threadId: "thr-3",
        senderEmail: "rep@exporter.com",
        recipientEmail: "hr-private@exporter.com",
        subject: "Employee Leave Request",
        snippet: "Personal vacation request",
        occurredAt: "2026-12-04T12:00:00Z",
      },
    ];

    const pureFilter = filterMessagesByContactAllowlist(
      rawBatch,
      ["buyer@eurofoods.eu"],
      "rep@exporter.com"
    );
    expect(pureFilter.accepted).toHaveLength(1);
    expect(pureFilter.skippedNonContactCount).toBe(2);
    expect(pureFilter.accepted[0].direction).toBe("inbound");

    const syncRes = await syncUserAllowlistedInbox("org-1", "rep-1", rawBatch);
    expect(syncRes.syncedCount).toBe(1);
    expect(syncRes.skippedNonContactCount).toBe(2);
    expect(db.synced_email_messages).toHaveLength(1);
    expect(db.synced_email_messages[0].contact_id).toBe("contact-allowlisted");

    // Sanitized overview must never leak encrypted_access_token fields
    const overview = await getTenantIntegrationsOverview("org-1", "rep-1");
    expect(JSON.stringify(overview)).not.toContain("encrypted_access_token");
    expect(JSON.stringify(overview)).not.toContain("ya29.secret_live_token");
  });

  it("restricts active email provider & source-of-truth configuration strictly to Workspace Admin", async () => {
    await expect(
      setOrganizationEmailProvider("org-1", "employee", "outlook")
    ).rejects.toThrow(ForbiddenError);

    await expect(
      updateSourceOfTruthMapping("org-1", "mgr-1", "manager", {
        entity_type: "orders",
        source_mode: "erp_webhook",
      })
    ).rejects.toThrow(ForbiddenError);

    const provider = await setOrganizationEmailProvider("org-1", "admin", "outlook");
    expect(provider).toBe("outlook");

    const mapping = await updateSourceOfTruthMapping("org-1", "adm-1", "admin", {
      entity_type: "orders",
      source_mode: "erp_webhook",
      provider_label: "SAP Business One",
    });
    expect(mapping.sourceMode).toBe("erp_webhook");
  });
});
