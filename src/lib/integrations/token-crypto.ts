import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function resolveEncryptionKeyBytes(): Buffer {
  const rawSecret =
    process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    (process.env.NODE_ENV === "test"
      ? "vitest-ephemeral-local-key-not-for-production"
      : "");

  if (!rawSecret) {
    throw new Error(
      "Missing server secret: INTEGRATION_TOKEN_ENCRYPTION_KEY or SUPABASE_SERVICE_ROLE_KEY is required to encrypt OAuth tokens."
    );
  }

  return crypto.createHash("sha256").update(rawSecret, "utf8").digest();
}

/**
 * Encrypts sensitive OAuth access/refresh tokens at rest using AES-256-GCM.
 */
export function encryptOAuthToken(plaintext: string): string {
  const key = resolveEncryptionKeyBytes();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts AES-256-GCM encrypted OAuth tokens exclusively in server runtime.
 */
export function decryptOAuthToken(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted token payload.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = resolveEncryptionKeyBytes();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(dataB64, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
