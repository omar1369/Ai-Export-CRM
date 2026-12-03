import { z } from "zod";

export const PricingTierSchema = z.object({
  id: z.enum(["starter", "professional", "enterprise"]),
  badge: z.string().min(1).max(60),
  name: z.string().min(1).max(60),
  description: z.string().min(1).max(300),
  priceLabel: z.string().min(1).max(80),
  subLabel: z.string().min(1).max(120),
  features: z.array(z.string().min(1).max(180)).min(1).max(12),
  ctaLabel: z.string().min(1).max(60),
  highlighted: z.boolean().default(false),
});

export const PricingContentSchema = z.object({
  headline: z.string().min(1).max(140),
  subheadline: z.string().min(1).max(400),
  governanceNoticeTitle: z.string().max(120).nullable().optional(),
  governanceNoticeBody: z.string().max(600).nullable().optional(),
  showGovernanceNotice: z.boolean().default(true),
  tiers: z.array(PricingTierSchema).length(3),
});

export const LegalSectionSchema = z.object({
  heading: z.string().min(1).max(140),
  paragraphs: z.array(z.string().min(1).max(4000)).min(1).max(20),
});

export const LegalContentSchema = z.object({
  title: z.string().min(1).max(140),
  subtitle: z.string().min(1).max(400),
  versionLabel: z.string().min(1).max(80),
  showDraftNotice: z.boolean().default(true),
  draftNoticeTitle: z.string().max(140).nullable().optional(),
  draftNoticeBody: z.string().max(800).nullable().optional(),
  sections: z.array(LegalSectionSchema).min(1).max(25),
});

export type PricingContent = z.infer<typeof PricingContentSchema>;
export type LegalContent = z.infer<typeof LegalContentSchema>;
export type PlatformContentKey = "pricing" | "privacy" | "terms";
