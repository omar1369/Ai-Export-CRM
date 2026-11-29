import { describe, it, expect } from "vitest";
import {
  validateImageSignature,
  CardUploadValidationSchema,
  CaptureDraftInputSchema,
  DuplicateCheckQuerySchema,
  MAX_IMAGE_SIZE_BYTES,
} from "./capture";

describe("Capture Validation & Magic Bytes", () => {
  it("validates authentic JPEG header signatures (FF D8 FF)", () => {
    const jpegBuffer = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const result = validateImageSignature(jpegBuffer);
    expect(result.valid).toBe(true);
    expect(result.detectedMime).toBe("image/jpeg");
  });

  it("validates authentic PNG header signatures", () => {
    const pngBuffer = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const result = validateImageSignature(pngBuffer);
    expect(result.valid).toBe(true);
    expect(result.detectedMime).toBe("image/png");
  });

  it("validates authentic WebP header signatures (RIFF...WEBP)", () => {
    const webpBuffer = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x24, 0x00, 0x00, 0x00, // file length
      0x57, 0x45, 0x42, 0x50, // WEBP
    ]);
    const result = validateImageSignature(webpBuffer);
    expect(result.valid).toBe(true);
    expect(result.detectedMime).toBe("image/webp");
  });

  it("rejects malicious or invalid file signatures", () => {
    // Executable / shell script pretending to be jpg
    const fakeBuffer = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    const result = validateImageSignature(fakeBuffer);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("does not match supported image signatures");
  });

  it("rejects truncated buffers smaller than 12 bytes", () => {
    const tinyBuffer = new Uint8Array([0xff, 0xd8]);
    const result = validateImageSignature(tinyBuffer);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("too small");
  });

  it("validates CardUploadValidationSchema constraints", () => {
    const valid = {
      filename: "gulfood_card_01.jpg",
      mimeType: "image/jpeg" as const,
      sizeBytes: 1024 * 500, // 500 KB
    };
    expect(CardUploadValidationSchema.safeParse(valid).success).toBe(true);

    // Reject file size exceeding 10MB
    const oversized = {
      ...valid,
      sizeBytes: MAX_IMAGE_SIZE_BYTES + 1,
    };
    expect(CardUploadValidationSchema.safeParse(oversized).success).toBe(false);

    // Reject unsupported MIME type (e.g. SVG or PDF)
    const badMime = {
      ...valid,
      mimeType: "application/pdf",
    };
    expect(CardUploadValidationSchema.safeParse(badMime).success).toBe(false);
  });

  it("validates CaptureDraftInputSchema", () => {
    const draft = {
      original_notes: "Ahmed from Dubai interested in pasta.",
      exhibition_name: "Gulfood 2026",
    };
    const parsed = CaptureDraftInputSchema.parse(draft);
    expect(parsed.original_notes).toBe(draft.original_notes);
    expect(parsed.exhibition_name).toBe("Gulfood 2026");
  });

  it("validates DuplicateCheckQuerySchema", () => {
    expect(
      DuplicateCheckQuerySchema.safeParse({ email: "test@example.com", phone: "+12345678" }).success
    ).toBe(true);
    expect(DuplicateCheckQuerySchema.safeParse({ email: "invalid-email" }).success).toBe(false);
  });
});
