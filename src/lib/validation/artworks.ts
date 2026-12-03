import { z } from "zod";

export const ARTWORK_STATUSES = [
  "preparing",
  "internal_review",
  "customer_review",
  "approved",
  "changes_requested",
] as const;

export type ArtworkStatus = (typeof ARTWORK_STATUSES)[number];

export const ARTWORK_STATUS_LABELS: Record<ArtworkStatus, string> = {
  preparing: "Preparing",
  internal_review: "Internal Review",
  customer_review: "Customer Review",
  approved: "Approved (Locked)",
  changes_requested: "Changes Requested",
};

export const CreateArtworkSchema = z.object({
  deal_id: z.string().uuid().nullable().optional(),
  contact_id: z.string().uuid().nullable().optional(),
  sku_code: z.string().trim().max(80).nullable().optional(),
  product_name: z.string().trim().min(1, "Product name is required").max(200),
  packaging_format: z.string().trim().max(150).nullable().optional(),
  confirmed_production_date: z.string().nullable().optional(),
  confirmed_dispatch_date: z.string().nullable().optional(),
  file_name: z.string().trim().min(1, "Artwork file name is required").max(255),
  storage_path: z.string().trim().min(1, "Storage path is required").max(500),
  mime_type: z.string().max(100).nullable().optional(),
  file_size_bytes: z.number().int().nonnegative().nullable().optional(),
  change_notes: z.string().trim().max(500).nullable().optional(),
});

export const UpdateArtworkSchema = z.object({
  status: z.enum(ARTWORK_STATUSES).optional(),
  approval_evidence_notes: z.string().trim().max(1000).nullable().optional(),
  confirmed_production_date: z.string().nullable().optional(),
  confirmed_dispatch_date: z.string().nullable().optional(),
  new_version: z
    .object({
      file_name: z.string().trim().min(1).max(255),
      storage_path: z.string().trim().min(1).max(500),
      mime_type: z.string().max(100).nullable().optional(),
      file_size_bytes: z.number().int().nonnegative().nullable().optional(),
      change_notes: z.string().trim().max(500).nullable().optional(),
    })
    .optional(),
});
