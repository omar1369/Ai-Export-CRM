import { describe, it, expect } from "vitest";
import {
  generateInvitationToken,
  hashInvitationToken,
} from "./invitation";

describe("Invitation Cryptography & Token Hashing", () => {
  it("generates high-entropy 32-byte base64url tokens", () => {
    const token1 = generateInvitationToken();
    const token2 = generateInvitationToken();

    expect(token1).toBeDefined();
    expect(token2).toBeDefined();
    expect(token1).not.toBe(token2);
    // 32 bytes base64url encoded is 43 characters
    expect(token1.length).toBeGreaterThanOrEqual(42);
    expect(token1).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("produces deterministic SHA-256 hash in hex format", () => {
    const token = "test-invitation-token-1234567890";
    const hash1 = hashInvitationToken(token);
    const hash2 = hashInvitationToken(token);

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64); // 256 bits = 64 hex characters
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });

  it("produces different hashes for different tokens", () => {
    const hash1 = hashInvitationToken("token-A");
    const hash2 = hashInvitationToken("token-B");
    expect(hash1).not.toBe(hash2);
  });
});
