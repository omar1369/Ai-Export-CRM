import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createMarketingMetadata } from "@/lib/metadata";
import {
  Camera,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  Lock,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Mail,
  Kanban,
  Users,
} from "lucide-react";

export const metadata = createMarketingMetadata({
  title: "The Intelligent Relationship Desk for B2B Exporters",
  description:
    "Turn exhibition business cards and raw meeting notes into structured buyer requirements, grounded follow-up emails, and export pipeline deals in 60 seconds.",
  path: "/",
});

export default function HomePage() {
  return (
    <div className="flex flex-col space-y-20 md:space-y-32 py-12 md:py-20">
      {/* 1. Hero Section */}
      <section className="container max-w-6xl text-center space-y-8">
        <div className="inline-flex items-center gap-2">
          <Badge variant="info" className="px-3.5 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 me-1.5" />
            Purpose-Built for International Trade Exporters
          </Badge>
        </div>

        <div className="space-y-4 max-w-4xl mx-auto">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-text-primary leading-[1.12]">
            Never Lose an Exhibition Lead or Buyer Specification Again.
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-text-secondary max-w-3xl mx-auto leading-relaxed">
            Turn tradeshow business cards, notebooks, and scattered WhatsApp chats into structured buyer profiles, grounded follow-up emails, and export sales deals in 60 seconds.
          </p>
        </div>

        {/* Primary CTAs */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/contact">
            <Button size="lg" className="font-semibold shadow-sm text-sm md:text-base px-6">
              Request Product Demo
              <ArrowRight className="ms-2 h-4 w-4" />
            </Button>
          </Link>
          <Link href="#workflow">
            <Button variant="outline" size="lg" className="text-sm md:text-base">
              See How It Works
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="ghost" size="lg" className="text-sm md:text-base text-text-secondary">
              Sign In to Workspace
            </Button>
          </Link>
        </div>

        {/* Visual Hero Mockup */}
        <div className="pt-8">
          <div className="rounded-panel border border-border bg-surface shadow-modal overflow-hidden p-4 md:p-6 text-start max-w-5xl mx-auto">
            <div className="flex items-center justify-between pb-4 border-b border-border text-xs text-text-secondary">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-danger/80" />
                <span className="h-3 w-3 rounded-full bg-warning/80" />
                <span className="h-3 w-3 rounded-full bg-success/80" />
                <span className="font-mono text-text-muted ms-2">Dex AI Workspace · Quick Capture</span>
              </div>
              <Badge variant="outline">Verified 60-Second Workflow</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
              {/* Step 1 Visual */}
              <div className="rounded-card border border-border bg-surface-subtle p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-text-primary">
                  <span className="flex items-center gap-1.5">
                    <Camera className="h-4 w-4 text-primary" />
                    1. Card & Notes
                  </span>
                  <Badge variant="secondary" className="text-[10px]">Step 1</Badge>
                </div>
                <div className="h-28 rounded-control border border-dashed border-border bg-surface flex flex-col items-center justify-center text-text-muted text-xs p-2 text-center">
                  <span className="font-medium text-text-primary">card_sial_982.jpg</span>
                  <span className="text-[11px] text-text-secondary mt-1">Encrypted in Private Storage</span>
                </div>
                <div className="p-2.5 rounded-control bg-surface border border-border text-xs text-text-secondary leading-snug">
                  &ldquo;German distributor interested in spaghetti, 500g packaging, private label, 2 containers monthly. Follow up next Tuesday.&rdquo;
                </div>
              </div>

              {/* Step 2 Visual */}
              <div className="rounded-card border border-primary/30 bg-primary/5 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-primary">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" />
                    2. AI Structured Review
                  </span>
                  <Badge variant="info" className="text-[10px]">Human Approval</Badge>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="p-2 rounded-control bg-surface border border-border">
                    <div className="text-[10px] text-text-muted uppercase">Extracted Buyer</div>
                    <div className="font-semibold text-text-primary">Heinrich Schmidt</div>
                    <div className="text-text-secondary text-[11px]">Schmidt Logistics GmbH (Germany)</div>
                  </div>
                  <div className="p-2 rounded-control bg-surface border border-border space-y-1">
                    <div className="text-[10px] text-text-muted uppercase">Buyer Specifications</div>
                    <div className="flex justify-between text-[11px]">
                      <span>Product:</span> <span className="font-medium">Spaghetti 500g</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span>Quantity:</span> <span className="font-medium">2 x 40ft FCL / Monthly</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span>Private Label:</span> <span className="font-medium text-success">Yes</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span>Target Price:</span> <span className="text-text-muted font-mono">null (Unknown)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3 Visual */}
              <div className="rounded-card border border-border bg-surface-subtle p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-text-primary">
                  <span className="flex items-center gap-1.5">
                    <Mail className="h-4 w-4 text-primary" />
                    3. Grounded Follow-up
                  </span>
                  <Badge variant="secondary" className="text-[10px]">Manual Status</Badge>
                </div>
                <div className="p-2.5 rounded-control bg-surface border border-border space-y-1.5 text-xs text-start">
                  <div className="text-[10px] font-semibold text-text-muted uppercase">Generated Email Draft</div>
                  <div className="text-[11px] font-medium text-text-primary truncate">Subject: SIAL Paris Follow-up / Pasta Quotation</div>
                  <p className="text-[11px] text-text-secondary line-clamp-3 leading-relaxed">
                    Dear Mr. Schmidt, it was a pleasure discussing your monthly 2-container private-label pasta requirement at SIAL Paris...
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] text-text-muted pt-1">
                  <span className="flex items-center gap-1 text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Task: Follow up Tuesday
                  </span>
                  <span>Pipeline: Lead</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The 3-Step Core Workflow */}
      <section id="workflow" className="container max-w-6xl space-y-12 text-center">
        <div className="space-y-3 max-w-2xl mx-auto">
          <Badge variant="secondary">Field-Tested Architecture</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-text-primary">
            From Noisy Exhibition Hall to Structured Deal in 3 Steps
          </h2>
          <p className="text-sm sm:text-base text-text-secondary">
            Export specialists attend SIAL, Gulfood, or Anuga and meet dozens of buyers daily. Here is how context is captured without friction.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-start">
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="h-10 w-10 rounded-pill bg-primary/10 text-primary flex items-center justify-center font-bold mb-3">
                1
              </div>
              <CardTitle className="text-lg">Photograph & Note Context</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Take a picture of the buyer&apos;s business card using your mobile browser. Enter quick conversational notes (product, packaging, volume, target price). Client-side auto-save ensures notes survive even in halls with zero cellular signal.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-text-muted flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-text-secondary" />
              <span>Mobile-first camera integration</span>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between border-primary/20">
            <CardHeader>
              <div className="h-10 w-10 rounded-pill bg-primary text-primary-foreground flex items-center justify-center font-bold mb-3">
                2
              </div>
              <CardTitle className="text-lg">AI Entity Extraction & Review</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Our server-side Vision OCR and structured extraction engine organizes raw notes into concrete buyer specifications. The system flags potential duplicates and leaves unmentioned fields as null. You review, edit, and approve before saving.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-text-muted flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success" />
              <span>Mandatory human approval gateway</span>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="h-10 w-10 rounded-pill bg-primary/10 text-primary flex items-center justify-center font-bold mb-3">
                3
              </div>
              <CardTitle className="text-lg">Grounded Follow-up & Pipeline</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Automatically generate personalized email drafts grounded strictly in approved conversation facts. Schedule timezone-aware reminders for your sales reps. Track deal progress through all 7 export pipeline stages.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-text-muted flex items-center gap-2">
              <Clock className="h-4 w-4 text-text-secondary" />
              <span>No hallucinated commitments</span>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 3. Core Capabilities Grid */}
      <section className="container max-w-6xl space-y-12">
        <div className="space-y-3 text-center max-w-2xl mx-auto">
          <Badge variant="outline">Enterprise Foundation</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-text-primary">
            Engineered for Export Teams, Not Generic B2C Sales
          </h2>
          <p className="text-sm sm:text-base text-text-secondary">
            Generic CRMs treat leads as single email addresses. International export demands container tracking, packaging formats, and team visibility.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-start">
          <Card>
            <CardHeader>
              <FileText className="h-6 w-6 text-primary mb-2" />
              <CardTitle className="text-base">Packaging & Container Specs</CardTitle>
              <CardDescription className="text-xs">
                Track FCL/LCL container quantities, pillow pack or carton packaging formats, private-label compliance, and target port requirements.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Users className="h-6 w-6 text-primary mb-2" />
              <CardTitle className="text-base">Confirmed Permission Model B</CardTitle>
              <CardDescription className="text-xs">
                Active employees view all company contacts to avoid double-pitching buyers at tradeshows, but can edit only their assigned leads. Managers have full oversight.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Mail className="h-6 w-6 text-primary mb-2" />
              <CardTitle className="text-base">Anti-Hallucination Email Drafts</CardTitle>
              <CardDescription className="text-xs">
                AI drafts use only approved CRM facts. Missing lead times or unverified prices are highlighted with explicit placeholders rather than invented facts.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Clock className="h-6 w-6 text-primary mb-2" />
              <CardTitle className="text-base">Timezone-Aware Follow-ups</CardTitle>
              <CardDescription className="text-xs">
                Tasks scheduled at SIAL Paris or Gulfood Dubai adjust automatically to your export representative&apos;s local timezone to prevent false overdue alerts.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Kanban className="h-6 w-6 text-primary mb-2" />
              <CardTitle className="text-base">7-Stage Export Pipeline</CardTitle>
              <CardDescription className="text-xs">
                Track opportunities from initial exhibition meeting through Quotation Sent, Sample Sent, and Negotiation, with immutable audit stage histories.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <Lock className="h-6 w-6 text-primary mb-2" />
              <CardTitle className="text-base">Duplicate Lead Detection</CardTitle>
              <CardDescription className="text-xs">
                Flags potential duplicate contacts during review by normalized email and phone. The system prompts for human review; it never auto-merges records silently.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* 4. Privacy, Tenant Trust & Security Section */}
      <section className="container max-w-5xl">
        <div className="rounded-panel border border-border bg-surface-subtle p-8 md:p-12 space-y-6 text-start">
          <div className="flex items-center gap-2.5 text-primary">
            <Lock className="h-6 w-6" />
            <h3 className="text-xl md:text-2xl font-bold text-text-primary">
              Enterprise Multi-Tenancy & Data Privacy
            </h3>
          </div>
          <p className="text-xs md:text-sm text-text-secondary leading-relaxed">
            International export relationships and commercial negotiations are high-stakes trade secrets. We treat multi-tenant isolation as a mathematical requirement, not an optional feature:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="flex items-start gap-3 p-3.5 rounded-card bg-surface border border-border">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-text-primary">PostgreSQL Row Level Security</h4>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Every query executes under authenticated user context. PostgreSQL guarantees Tenant A cannot read or write Tenant B data.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-card bg-surface border border-border">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-text-primary">Encrypted Private Storage</h4>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Business card scans are stored in private buckets. Access requires verified session claims with short-lived 5-minute signed URLs.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-card bg-surface border border-border">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-text-primary">Zero Model Training on Your Data</h4>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Customer meeting notes, cards, and pricing discussions are never used to train or refine public AI models.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3.5 rounded-card bg-surface border border-border">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-text-primary">Composite Foreign Keys</h4>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Database constraints require matching organization IDs across child and parent records, preventing cross-tenant data corruption.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Honest MVP Boundaries (What We Do Not Do) */}
      <section className="container max-w-4xl text-center space-y-4">
        <Badge variant="warning">Product Scope Transparency</Badge>
        <h3 className="text-lg md:text-xl font-bold text-text-primary">
          Transparent MVP Scope Boundaries
        </h3>
        <p className="text-xs md:text-sm text-text-secondary max-w-2xl mx-auto leading-relaxed">
          In strict compliance with our product charter, the initial release focuses on high-speed capture, organization, and follow-up discipline. We do not make misleading claims:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-start">
          <div className="p-3.5 rounded-card border border-border bg-surface space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <AlertCircle className="h-4 w-4 text-warning shrink-0" />
              <span>No Automated Email Sending</span>
            </div>
            <p className="text-[11px] text-text-secondary">
              Emails are drafted in the platform and copied or launched via your email client. Sending and replies are manually tracked.
            </p>
          </div>

          <div className="p-3.5 rounded-card border border-border bg-surface space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <AlertCircle className="h-4 w-4 text-warning shrink-0" />
              <span>No Web Scraping or Enrichment</span>
            </div>
            <p className="text-[11px] text-text-secondary">
              We process only cards and notes given to your team. We do not scrape unverified contacts or mass enrich databases.
            </p>
          </div>

          <div className="p-3.5 rounded-card border border-border bg-surface space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <AlertCircle className="h-4 w-4 text-warning shrink-0" />
              <span>No Mass Cold Outreach</span>
            </div>
            <p className="text-[11px] text-text-secondary">
              Built for high-value B2B relationships. We do not support automated email blasts or bulk cold outreach spam.
            </p>
          </div>
        </div>
      </section>

      {/* 6. Bottom CTA Section */}
      <section className="container max-w-5xl text-center">
        <div className="rounded-panel border border-border bg-surface p-8 md:p-14 space-y-6 shadow-sm">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-text-primary tracking-tight">
            Ready to Streamline Your Next Exhibition Follow-Up?
          </h2>
          <p className="text-xs sm:text-base text-text-secondary max-w-xl mx-auto leading-relaxed">
            Schedule a walkthrough with our product architects to see how your sales team can capture and organize leads with precision.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/contact">
              <Button size="lg" className="font-semibold shadow-sm">
                Request a Product Walkthrough
                <ArrowRight className="ms-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/pricing">
              <Button variant="outline" size="lg">
                View Pricing Tiers
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
