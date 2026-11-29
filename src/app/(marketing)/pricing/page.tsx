import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { createMarketingMetadata } from "@/lib/metadata";
import { Check, ArrowRight, ShieldCheck, HelpCircle } from "lucide-react";

export const metadata = createMarketingMetadata({
  title: "Pricing Plans & Custom Quotes — AI Export CRM",
  description:
    "Explore tailored pricing tiers for export sales teams. Custom quotes based on your team size and exhibition schedule with zero hidden fees.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <div className="flex flex-col space-y-16 md:space-y-24 py-12 md:py-16">
      {/* 1. Header */}
      <section className="container max-w-5xl text-center space-y-4">
        <Badge variant="info">Commercial Transparency</Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-text-primary">
          Tailored Plans for Export Sales Teams
        </h1>
        <p className="text-sm sm:text-base md:text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
          Every export manufacturer has unique team sizes and international exhibition calendars. We provide transparent, custom quotes tailored to your exact workflow.
        </p>

        {/* Governance Notice */}
        <div className="max-w-2xl mx-auto pt-2">
          <Alert variant="info" title="Pricing Governance Notice">
            Final commercial pricing packages are currently being established with our initial pilot customers. In strict adherence to our engineering rules, we do not display fabricated monthly rates or synthetic plan quotas. Contact our team for an exact quote.
          </Alert>
        </div>
      </section>

      {/* 2. Plan Tiers Grid */}
      <section className="container max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch text-start">
          {/* Starter Plan */}
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-4">
              <Badge variant="secondary" className="w-fit mb-2 text-[10px]">
                Pilot Desk
              </Badge>
              <CardTitle className="text-xl">Starter</CardTitle>
              <CardDescription className="text-xs min-h-[32px]">
                For independent export specialists and small sales teams getting started with exhibition lead capture.
              </CardDescription>
              <div className="pt-4 pb-2 border-b border-border">
                <span className="text-2xl font-bold text-text-primary">Custom Quote</span>
                <span className="text-xs text-text-secondary block mt-0.5">Based on 1–3 sales reps</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 flex-1 text-xs text-text-secondary">
              <div className="font-semibold text-text-primary text-xs uppercase tracking-wider">
                Included Capabilities:
              </div>
              <ul className="space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Mobile-first business card capture</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>AI meeting-note organization & buyer specs</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Option B contact visibility model</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>7-stage export sales pipeline</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Grounded follow-up email drafting</span>
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <Link href="/contact?plan=starter" className="w-full">
                <Button variant="outline" className="w-full justify-center">
                  Request Starter Quote
                </Button>
              </Link>
            </CardFooter>
          </Card>

          {/* Professional Plan (Highlighted) */}
          <Card className="flex flex-col justify-between border-primary ring-1 ring-primary/30 relative shadow-card">
            <div className="absolute -top-3 inset-inline-end-6">
              <Badge variant="default" className="text-[10px] px-2.5 py-0.5">
                Recommended for Trade Teams
              </Badge>
            </div>
            <CardHeader className="pb-4">
              <Badge variant="info" className="w-fit mb-2 text-[10px]">
                Trade Department
              </Badge>
              <CardTitle className="text-xl">Professional</CardTitle>
              <CardDescription className="text-xs min-h-[32px]">
                For growing export manufacturers and commercial sales departments attending multiple international fairs.
              </CardDescription>
              <div className="pt-4 pb-2 border-b border-border">
                <span className="text-2xl font-bold text-text-primary">Custom Quote</span>
                <span className="text-xs text-text-secondary block mt-0.5">For teams of 4–15 members</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 flex-1 text-xs text-text-secondary">
              <div className="font-semibold text-text-primary text-xs uppercase tracking-wider">
                Everything in Starter, plus:
              </div>
              <ul className="space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span className="font-medium text-text-primary">Manager oversight & team assignment controls</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>Duplicate lead review & merge prevention</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>Timezone-aware team follow-up tracking</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>Immutable deal stage history audit trail</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span>Multiple contact associations per export deal</span>
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <Link href="/contact?plan=professional" className="w-full">
                <Button className="w-full justify-center font-semibold">
                  Request Professional Quote
                </Button>
              </Link>
            </CardFooter>
          </Card>

          {/* Enterprise Plan */}
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-4">
              <Badge variant="secondary" className="w-fit mb-2 text-[10px]">
                Global Export House
              </Badge>
              <CardTitle className="text-xl">Enterprise</CardTitle>
              <CardDescription className="text-xs min-h-[32px]">
                For large multi-division food and manufacturing conglomerates requiring dedicated infrastructure and governance.
              </CardDescription>
              <div className="pt-4 pb-2 border-b border-border">
                <span className="text-2xl font-bold text-text-primary">Custom Pricing</span>
                <span className="text-xs text-text-secondary block mt-0.5">Unlimited seats & multi-workspace</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 flex-1 text-xs text-text-secondary">
              <div className="font-semibold text-text-primary text-xs uppercase tracking-wider">
                Everything in Professional, plus:
              </div>
              <ul className="space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Multiple organization workspaces</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Custom data retention & compliance schedules</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Dedicated customer success engineer</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>REST API integration access</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  <span>Custom SLA & onboarding workshops</span>
                </li>
              </ul>
            </CardContent>
            <CardFooter>
              <Link href="/contact?plan=enterprise" className="w-full">
                <Button variant="outline" className="w-full justify-center">
                  Contact Enterprise Sales
                </Button>
              </Link>
            </CardFooter>
          </Card>
        </div>
      </section>

      {/* 3. Frequently Asked Questions */}
      <section className="container max-w-4xl space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-xl sm:text-3xl font-bold text-text-primary">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary">
            Common questions regarding commercial onboarding and plan structures.
          </p>
        </div>

        <div className="space-y-4 text-start">
          <div className="p-4 rounded-card border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>How is our custom quote determined?</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed ps-6">
              Quotes are calculated transparently based on your active team size (number of export sales reps and managers) and the volume of tradeshows your company attends annually.
            </p>
          </div>

          <div className="p-4 rounded-card border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>Is mobile business card capture included in all tiers?</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed ps-6">
              Yes. Mobile capture via your smartphone browser is the primary field workflow and is fully supported across Starter, Professional, and Enterprise tiers without extra add-on fees.
            </p>
          </div>

          <div className="p-4 rounded-card border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <HelpCircle className="h-4 w-4 text-primary" />
              <span>How is our confidential trade data isolated from other companies?</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed ps-6">
              Every workspace is protected by PostgreSQL Row Level Security (RLS) and Composite Foreign Keys. Your buyer contacts, specifications, and pricing discussions are physically segregated at the database engine level.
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
            <Link href="/contact">
              <Button size="lg" className="font-semibold shadow-sm">
                Get a Custom Quote
                <ArrowRight className="ms-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
