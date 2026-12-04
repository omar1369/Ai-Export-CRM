import { z } from "zod";

export const CreateBuyerPortalLinkSchema = z.object({
  deal_id: z.string().uuid("Valid deal_id is required"),
  contact_id: z.string().uuid().nullable().optional(),
  label: z.string().trim().min(2).max(120).default("Buyer Deal Room"),
  expires_in_days: z.coerce.number().int().min(1).max(90).default(14),
  share_quotations: z.boolean().default(true),
  share_artworks: z.boolean().default(true),
  share_samples: z.boolean().default(true),
  share_shipments: z.boolean().default(true),
});
