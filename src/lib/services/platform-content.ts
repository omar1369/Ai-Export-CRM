import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError } from "@/lib/auth/authorization";
import {
  LegalContent,
  LegalContentSchema,
  PlatformContentKey,
  PricingContent,
  PricingContentSchema,
} from "@/lib/validation/platform-content";

/**
 * Checks whether an authenticated user email is an allowlisted Platform Owner Admin
 * authorized to update public marketing pricing & legal documents.
 */
export function isPlatformAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const rawList = process.env.PLATFORM_ADMIN_EMAILS || "";
  const allowed = rawList
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  return (
    Boolean(url) &&
    !url.includes("placeholder-project.supabase.co") &&
    Boolean(key) &&
    !key.includes("placeholder-")
  );
}

export const DEFAULT_PRICING_CONTENT: PricingContent = {
  headline: "Tailored Plans for Export Sales Teams",
  subheadline:
    "Every export manufacturer has unique team sizes and international exhibition calendars. We provide transparent, custom quotes tailored to your exact workflow.",
  governanceNoticeTitle: "Pricing Governance Notice",
  governanceNoticeBody:
    "Commercial pricing packages are finalized with pilot organizations and managed directly by platform administrators. Contact our team for a tailored quote.",
  showGovernanceNotice: true,
  tiers: [
    {
      id: "starter",
      badge: "Pilot Desk",
      name: "Starter",
      description:
        "For independent export specialists and small sales teams getting started with exhibition lead capture.",
      priceLabel: "Custom Quote",
      subLabel: "Based on 1–3 sales reps",
      features: [
        "Mobile-first business card capture",
        "AI meeting-note organization & buyer specs",
        "Option B contact visibility model",
        "7-stage export sales pipeline",
        "Grounded follow-up email drafting",
      ],
      ctaLabel: "Request Starter Quote",
      highlighted: false,
    },
    {
      id: "professional",
      badge: "Trade Department",
      name: "Professional",
      description:
        "For growing export manufacturers and commercial sales departments attending multiple international fairs.",
      priceLabel: "Custom Quote",
      subLabel: "For teams of 4–15 members",
      features: [
        "Manager oversight & team assignment controls",
        "Duplicate lead review & merge prevention",
        "Timezone-aware team follow-up tracking",
        "Immutable deal stage history audit trail",
        "Multiple contact associations per export deal",
      ],
      ctaLabel: "Request Professional Quote",
      highlighted: true,
    },
    {
      id: "enterprise",
      badge: "Global Export House",
      name: "Enterprise",
      description:
        "For large multi-division food and manufacturing conglomerates requiring dedicated infrastructure and governance.",
      priceLabel: "Custom Pricing",
      subLabel: "Unlimited seats & multi-workspace",
      features: [
        "Multiple organization workspaces",
        "Custom data retention & compliance schedules",
        "Dedicated customer success engineer",
        "REST API integration access",
        "Custom SLA & onboarding workshops",
      ],
      ctaLabel: "Contact Enterprise Sales",
      highlighted: false,
    },
  ],
};

export const DEFAULT_PRIVACY_CONTENT: LegalContent = {
  title: "Privacy Policy & Data Protection",
  subtitle:
    "How Dex AI collects, processes, and protects confidential international trade information, customer records, and employee interactions.",
  versionLabel: "Version 1.0 (Initial Platform Standard)",
  showDraftNotice: true,
  draftNoticeTitle: "Pre-Launch Operational Draft & Counsel Review Notice",
  draftNoticeBody:
    "This document outlines the architectural data-handling principles enforced by Dex AI. Platform administrators can publish counsel-reviewed updates directly from Settings.",
  sections: [
    {
      heading: "1. Multi-Tenant Architectural Isolation",
      paragraphs: [
        "Dex AI is engineered from the database layer upwards as a strict multi-tenant platform. Every trade contact, meeting note, attachment, and pipeline stage is scoped to your organization's unique tenant identifier.",
        "We enforce PostgreSQL Row-Level Security (RLS) and composite foreign keys on tenant tables so rival organizations cannot access or mutate your trade secrets or buyer relationships.",
      ],
    },
    {
      heading: "2. Information We Process",
      paragraphs: [
        "Account Identifiers: Work email, full name, and assigned workspace role (Admin, Manager, or Employee).",
        "Trade & Contact Records: Buyer names, company profiles, phone numbers, email addresses, destination countries, and buyer specifications recorded by your team.",
        "Exhibition & Meeting Raw Inputs: Business card photographs and meeting notes stored in private organization-scoped buckets with short-lived signed URLs.",
      ],
    },
    {
      heading: "3. Stateless AI Processing & Zero Foundation-Model Training",
      paragraphs: [
        "Your business cards, meeting notes, and commercial details are never used to train foundation models. AI extraction and email drafting operate strictly server-side with ephemeral state (store: false) and mandatory human review prior to committing records.",
      ],
    },
  ],
};

export const DEFAULT_TERMS_CONTENT: LegalContent = {
  title: "Terms of Service",
  subtitle:
    "The legal and operational terms governing access to and usage of the Dex AI multi-tenant export CRM platform.",
  versionLabel: "Version 1.0 (Initial Platform Standard)",
  showDraftNotice: true,
  draftNoticeTitle: "Pre-Launch Operational Draft & Counsel Review Notice",
  draftNoticeBody:
    "These terms outline platform responsibilities and human-in-the-loop safeguards. Platform administrators can publish updated binding terms directly from Settings.",
  sections: [
    {
      heading: "1. Platform Purpose & Scope of Service",
      paragraphs: [
        "Dex AI provides a cloud-hosted, multi-tenant software system designed for commercial export teams to manage trade contacts, capture exhibition interactions, track follow-ups, and manage export pipelines.",
        "The platform does not provide legal, customs brokerage, maritime insurance, or currency hedging advice. Export contracts and commercial commitments remain solely between the tenant organization and its buyers.",
      ],
    },
    {
      heading: "2. Accounts & Tenant Administration",
      paragraphs: [
        "Each tenant organization designates at least one Administrator responsible for user seat allocation and role assignments.",
        "Under Permission Model B, employees can view organization contacts and edit contacts assigned to them, while managers and administrators oversee organization-wide assignments.",
      ],
    },
    {
      heading: "3. Human Verification & AI Assistive Disclaimers",
      paragraphs: [
        "All AI extraction and drafting tools are assistive only. The exporting company and its representatives retain sole responsibility for verifying all figures, pricing, specifications, Incoterms, and email messages prior to sending.",
        "Dex AI does not automatically send emails, alter deal stages, or execute commercial commitments without explicit human initiation.",
      ],
    },
  ],
};

export async function getPlatformSiteContent(key: "pricing"): Promise<PricingContent>;
export async function getPlatformSiteContent(key: "privacy" | "terms"): Promise<LegalContent>;
export async function getPlatformSiteContent(
  key: PlatformContentKey
): Promise<PricingContent | LegalContent> {
  const fallback =
    key === "pricing"
      ? DEFAULT_PRICING_CONTENT
      : key === "privacy"
      ? DEFAULT_PRIVACY_CONTENT
      : DEFAULT_TERMS_CONTENT;

  if (!isSupabaseConfigured()) {
    return fallback;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("platform_site_content")
      .select("content")
      .eq("key", key)
      .maybeSingle();

    if (error || !data?.content) {
      return fallback;
    }

    if (key === "pricing") {
      const parsed = PricingContentSchema.safeParse(data.content);
      return parsed.success ? parsed.data : fallback;
    }

    const parsed = LegalContentSchema.safeParse(data.content);
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export async function updatePlatformSiteContent(
  callerEmail: string,
  key: PlatformContentKey,
  payload: unknown
): Promise<PricingContent | LegalContent> {
  if (!isPlatformAdminEmail(callerEmail)) {
    throw new ForbiddenError(
      "Only authorized Platform Owner Administrators can modify public pricing or legal content."
    );
  }

  const validated =
    key === "pricing"
      ? PricingContentSchema.parse(payload)
      : LegalContentSchema.parse(payload);

  const adminClient = createAdminClient();
  const { error } = await adminClient.from("platform_site_content").upsert(
    {
      key,
      content: validated,
      updated_by_email: callerEmail.toLowerCase(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    throw new Error(`Failed to persist ${key} content: ${error.message}`);
  }

  return validated;
}
