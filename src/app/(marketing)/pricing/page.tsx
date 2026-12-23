import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { createMarketingMetadata } from "@/lib/metadata";
import { getPlatformSiteContent } from "@/lib/services/platform-content";
import { Check, ArrowRight, ShieldCheck, HelpCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = createMarketingMetadata({
  title: "Pricing Plans & Quotes",
  description:
    "Explore tailored pricing tiers for export sales teams. Custom quotes or published plans based on your team size and exhibition schedule.",
  path: "/pricing",
});

export default async function PricingPage() {
  const pricing = await getPlatformSiteContent("pricing");

  return (
    <div className="flex flex-col space-y-16 md:space-y-24 py-12 md:py-16">
      {/* 1. Header */}
      <section className="container max-w-5xl text-center space-y-4">
        <Badge variant="info">Commercial Transparency</Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-text-primary">
          {pricing.headline}
        </h1>
        <p className="text-sm sm:text-base md:text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
          {pricing.subheadline}
        </p>

        {pricing.showGovernanceNotice && pricing.governanceNoticeBody && (
          <div className="max-w-2xl mx-auto pt-2">
            <Alert variant="info" title={pricing.governanceNoticeTitle || "Commercial Note"}>
              {pricing.governanceNoticeBody}
            </Alert>
          </div>
        )}
      </section>

      {/* 2. Plan Tiers Grid */}
      <section className="container max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch text-start">
          {pricing.tiers.map((tier) => (
            <Card
              key={tier.id}
              className={
                tier.highlighted
                  ? "flex flex-col justify-between border-primary ring-1 ring-primary/30 relative shadow-card"
                  : "flex flex-col justify-between"
              }
            >
              {tier.highlighted && (
                <div className="absolute -top-3 inset-inline-end-6">
                  <Badge variant="default" className="text-[10px] px-2.5 py-0.5">
                    Recommended for Trade Teams
                  </Badge>
                </div>
              )}
              <CardHeader className="pb-4">
                <Badge
                  variant={tier.highlighted ? "info" : "secondary"}
                  className="w-fit mb-2 text-[10px]"
                >
                  {tier.badge}
                </Badge>
                <CardTitle className="text-xl">{tier.name}</CardTitle>
                <CardDescription className="text-xs min-h-[32px]">
                  {tier.description}
                </CardDescription>
                <div className="pt-4 pb-2 border-b border-border">
                  <span className="text-2xl font-bold text-text-primary">{tier.priceLabel}</span>
                  <span className="text-xs text-text-secondary block mt-0.5">{tier.subLabel}</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 flex-1 text-xs text-text-secondary">
                <div className="font-semibold text-text-primary text-xs uppercase tracking-wider">
                  Included Capabilities:
                </div>
                <ul className="space-y-2">
                  {tier.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          tier.highlighted ? "text-primary" : "text-success"
                        }`}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Link
                  href={`/contact?plan=${tier.id}`}
                  className={buttonVariants({
                    variant: tier.highlighted ? "default" : "outline",
                    className: "w-full justify-center font-semibold",
                  })}
                >
                  {tier.ctaLabel}
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      {/* 3. Frequently Asked Questions */}
      <section className="container max-w-4xl space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-xl sm:text-3xl font-bold text-text-primary">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary">
            Common questions regarding commercial onboarding and multi-tenant data isolation.
          </p>
        </div>

        <div className="space-y-4 text-start">
          <div className="p-4 rounded-card border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>Is mobile business card capture included in all tiers?</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed ps-6">
              Yes. Mobile capture via your smartphone browser is the primary field workflow and is supported across Starter, Professional, and Enterprise plans.
            </p>
          </div>

          <div className="p-4 rounded-card border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>How is our confidential trade data isolated from other companies?</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed ps-6">
              Every workspace is protected by PostgreSQL Row Level Security (RLS) and Composite Foreign Keys. Your buyer contacts, specifications, and pricing discussions are strictly segregated per organization.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Bottom CTA */}
      <section className="container max-w-4xl text-center">
        <div className="p-8 rounded-panel border border-border bg-surface space-y-4">
          <ShieldCheck className="h-8 w-8 text-primary mx-auto" />
          <h3 className="text-xl md:text-2xl font-bold text-text-primary">
            Ready to Discuss Your Team&apos;s Setup?
          </h3>
          <p className="text-xs sm:text-sm text-text-secondary max-w-lg mx-auto">
            Contact our export software architects to receive a tailored commercial proposal for your sales department.
          </p>
          <div className="pt-2">
            <Link
              href="/contact"
              className={buttonVariants({ size: "lg", className: "font-semibold shadow-sm" })}
            >
              Get a Custom Quote
              <ArrowRight className="ms-2 h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
