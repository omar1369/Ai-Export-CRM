import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  hashInvitationToken,
  generateInvitationToken,
  getInvitationByToken,
  acceptInvitation,
} from "@/lib/services/invitation";
import { createAdminClient } from "@/lib/supabase/admin";

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(),
}));

describe("Phase 10 Security: Invitation Token Lifecycle & Token Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Cryptographic Token Generation & Hashing", () => {
    it("generates high-entropy base64url tokens with at least 32 bytes of randomness", () => {
      const token1 = generateInvitationToken();
      const token2 = generateInvitationToken();

      expect(token1).not.toBe(token2);
      expect(token1.length).toBeGreaterThanOrEqual(40);
      expect(/^[A-Za-z0-9_-]+$/.test(token1)).toBe(true);
    });

    it("generates deterministic SHA-256 hex hashes of exactly 64 characters", () => {
      const token = "secure-invite-token-alpha-1234567890";
      const hash1 = hashInvitationToken(token);
      const hash2 = hashInvitationToken(token);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
      expect(/^[0-9a-f]{64}$/.test(hash1)).toBe(true);
    });

    it("ensures different tokens yield completely distinct hashes", () => {
      const hashA = hashInvitationToken("token-a");
      const hashB = hashInvitationToken("token-b");
      expect(hashA).not.toBe(hashB);
    });
  });

  describe("Token Validation & Abuse Prevention", () => {
    it("rejects malformed or empty raw tokens immediately without DB lookup", async () => {
      const shortTokenResult = await getInvitationByToken("short");
      expect(shortTokenResult.valid).toBe(false);
      expect(shortTokenResult.reason).toBe("NOT_FOUND");

      const emptyTokenResult = await getInvitationByToken("");
      expect(emptyTokenResult.valid).toBe(false);
      expect(emptyTokenResult.reason).toBe("NOT_FOUND");
    });

    it("rejects revoked invitation tokens", async () => {
      const mockAdminClient = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: "inv-1",
                  organization_id: "org-1",
                  email: "invited@buyer.com",
                  role: "employee",
                  expires_at: new Date(Date.now() + 86400000).toISOString(),
                  accepted_at: null,
                  revoked_at: new Date(Date.now() - 3600000).toISOString(),
                  organizations: { name: "Alpha Exporters" },
                },
                error: null,
              }),
            }),
          }),
        }),
      };
      (createAdminClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockAdminClient);

      const result = await getInvitationByToken("valid-length-revoked-token-123456789");
      expect(result.valid).toBe(false);
      expect(result.reason).toBe("REVOKED");
    });

    it("rejects already accepted invitation tokens (replay prevention)", async () => {
      const mockAdminClient = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: "inv-2",
                  organization_id: "org-1",
                  email: "invited@buyer.com",
                  role: "employee",
                  expires_at: new Date(Date.now() + 86400000).toISOString(),
                  accepted_at: new Date(Date.now() - 1000).toISOString(),
                  revoked_at: null,
                  organizations: { name: "Alpha Exporters" },
                },
                error: null,
              }),
            }),
          }),
        }),
      };
      (createAdminClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockAdminClient);

      const result = await getInvitationByToken("valid-length-accepted-token-123456789");
      expect(result.valid).toBe(false);
      expect(result.reason).toBe("ALREADY_ACCEPTED");
    });

    it("rejects expired invitation tokens", async () => {
      const mockAdminClient = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: {
                  id: "inv-3",
                  organization_id: "org-1",
                  email: "invited@buyer.com",
                  role: "employee",
                  expires_at: new Date(Date.now() - 86400000).toISOString(),
                  accepted_at: null,
                  revoked_at: null,
                  organizations: { name: "Alpha Exporters" },
                },
                error: null,
              }),
            }),
          }),
        }),
      };
      (createAdminClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockAdminClient);

      const result = await getInvitationByToken("valid-length-expired-token-123456789");
      expect(result.valid).toBe(false);
      expect(result.reason).toBe("EXPIRED");
    });

    it("accepts valid invitation token and provisions membership safely", async () => {
      const mockAdminClient = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === "invitations") {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: {
                      id: "inv-valid",
                      organization_id: "org-target",
                      email: "alice@tradecorp.com",
                      role: "employee",
                      expires_at: new Date(Date.now() + 86400000).toISOString(),
                      accepted_at: null,
                      revoked_at: null,
                      organizations: { name: "Alpha Exporters" },
                    },
                    error: null,
                  }),
                }),
              }),
              update: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  is: vi.fn().mockResolvedValue({ error: null }),
                }),
              }),
            };
          }
          if (table === "memberships") {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                  }),
                }),
              }),
              upsert: vi.fn().mockResolvedValue({ error: null }),
            };
          }
          return {};
        }),
      };
      (createAdminClient as unknown as ReturnType<typeof vi.fn>).mockReturnValue(mockAdminClient);

      const res = await acceptInvitation({
        rawToken: "valid-length-good-token-1234567890",
        userId: "user-alice-new",
      });

      expect(res.organizationId).toBe("org-target");
      expect(res.role).toBe("employee");
    });
  });
});
