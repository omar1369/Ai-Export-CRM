import { z } from "zod";

// Allowed MIME types for business card images
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

// Maximum allowed image file size: 10MB
export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10,485,760 bytes

/**
 * Validates binary buffer signatures (magic numbers) to prevent file extension spoofing.
 */
export function validateImageSignature(buffer: Uint8Array): {
  valid: boolean;
  detectedMime?: AllowedImageMimeType;
  error?: string;
} {
  if (buffer.length < 12) {
    return { valid: false, error: "File buffer too small to determine image signature" };
  }

  // JPEG signature: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, detectedMime: "image/jpeg" };
  }

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { valid: true, detectedMime: "image/png" };
  }

  // WEBP signature: RIFF (bytes 0-3) ... WEBP (bytes 8-11)
  if (
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46 && // F
    buffer[8] === 0x57 && // W
    buffer[9] === 0x45 && // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50 // P
  ) {
    return { valid: true, detectedMime: "image/webp" };
  }

  return {
    valid: false,
    error: "File content does not match supported image signatures (JPEG, PNG, WebP)",
  };
}

/**
 * Validates uploaded card metadata.
 */
export const CardUploadValidationSchema = z.object({
  filename: z
    .string()
    .min(1, "Filename is required")
    .max(255)
    .regex(/^[^<>:"/\\|?*\x00-\x1F]+$/, "Filename contains invalid characters"),
  mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  sizeBytes: z
    .number()
    .positive("File size must be greater than 0")
    .max(MAX_IMAGE_SIZE_BYTES, "Image size exceeds 10MB limit"),
});

/**
 * Draft Lead Capture Input Schema (saving checkpoint before AI).
 */
export const CaptureDraftInputSchema = z.object({
  id: z.string().uuid().optional(),
  attachment_id: z.string().uuid().nullable().optional(),
  original_notes: z.string().default(""),
  exhibition_name: z.string().max(100).nullable().optional(),
  exhibition_date: z.string().max(20).nullable().optional(),
  exhibition_location: z.string().max(100).nullable().optional(),
});

export type CaptureDraftInput = z.infer<typeof CaptureDraftInputSchema>;

/**
 * Check Duplicate Contacts Query Schema.
 */
export const DuplicateCheckQuerySchema = z.object({
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().min(3).optional().or(z.literal("")),
  fullName: z.string().min(2).optional().or(z.literal("")),
  companyName: z.string().min(2).optional().or(z.literal("")),
});

export type DuplicateCheckQuery = z.infer<typeof DuplicateCheckQuerySchema>;
