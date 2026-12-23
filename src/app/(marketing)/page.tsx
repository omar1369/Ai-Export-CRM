import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createMarketingMetadata } from "@/lib/metadata";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Database,
  FileCheck2,
  FileText,
  Globe2,
  Landmark,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  Package,
  ShieldCheck,
  Ship,
  Sparkles,
  UserCheck,
} from "lucide-react";

export const metadata = createMarketingMetadata({
  title: "Turn Exhibition Leads Into Delivered Export Orders",
  description:
    "Capture buyer cards in 60 seconds, issue multi-option FOB/CIF quotations, track packaging & container milestones, and share live buyer portals.",
  path: "/",
});

export default function HomePage() {
  return (
    <div
      className="flex flex-col space-y-20 md:space-y-28 py-12 md:py-20 relative"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(20, 42, 67, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(20, 42, 67, 0.035) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
      }}
    >
      {/* 1. Editorial Hero + Workspace Browser Frame */}
      <section className="container max-w-6xl space-y-12">
        <div className="text-center space-y-6 max-w-4xl mx-auto">
          <div className="inline-flex items-center justify-center">
            <Badge
              variant="outline"
              className="px-4 py-1 text-xs font-semibold bg-surface shadow-subtle border-border text-text-primary"
            >
              <Sparkles className="h-3.5 w-3.5 me-1.5 text-primary" />
              B2B Export Operating System
            </Badge>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-[56px] font-extrabold tracking-tight text-text-primary leading-[1.08]">
            Turn Exhibition Leads Into Delivered Export Orders.
          </h1>

          <p className="text-base sm:text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Capture buyer cards in 60 seconds, issue multi-option FOB/CIF quotations, track packaging &amp; container milestones, and share live buyer portals.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/contact"
              className={buttonVariants({
                size: "lg",
                className: "font-semibold shadow-sm text-sm md:text-base px-6 rounded-pill",
              })}
            >
              Request Product Demo
              <ArrowRight className="ms-2 h-4 w-4 rtl:rotate-180" />
            </Link>
            <Link
              href="/login"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "text-sm md:text-base rounded-pill bg-surface",
              })}
            >
              Sign In to Workspace
            </Link>
          </div>
        </div>

        {/* Interactive-Style Browser Frame Showcase (Illustrative Sample Preview) */}
        <div className="relative max-w-5xl mx-auto pt-4 pb-6 px-2 sm:px-6">
          {/* Top-Left Floating OCR Micro-Card */}
          <div className="hidden md:flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 shadow-popover absolute -top-2 start-0 z-20 max-w-[235px]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="text-start">
              <p className="text-xs font-bold text-text-primary leading-tight">
                Business Card
              </p>
              <p className="text-[11px] text-text-secondary">
                OCR Verified (60s)
              </p>
            </div>
          </div>

          {/* Browser Window Frame */}
          <div className="rounded-[20px] border border-border bg-surface shadow-modal overflow-hidden">
            {/* Browser Top Chrome */}
            <div className="flex items-center justify-between border-b border-border bg-surface-subtle px-4 py-2.5 text-xs text-text-muted">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-warning/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-4 py-1 text-[11px] font-medium text-text-secondary">
                <Lock className="h-3 w-3 text-primary" />
                <span>Dex AI Workspace · Sample Preview</span>
              </div>
              <Badge variant="outline" className="text-[10px] hidden sm:inline-flex">
                Multi-Tenant RLS
              </Badge>
            </div>

            {/* Simulated Workspace Split Layout */}
            <div className="grid grid-cols-1 md:grid-cols-12 text-start">
              {/* Mini Sidebar */}
              <div className="hidden md:flex md:col-span-3 flex-col justify-between bg-[#142A43] text-white/85 p-4 space-y-6">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 rounded-control px-2.5 py-2 text-white/75">
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    <span>Dashboard</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-control bg-[#168C85]/25 border border-[#168C85]/50 px-2.5 py-2 text-white font-semibold">
                    <Camera className="h-3.5 w-3.5 text-[#7CE5DE]" />
                    <span>Quick Capture</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-control px-2.5 py-2 text-white/75">
                    <FileText className="h-3.5 w-3.5" />
                    <span>Quotations</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-control px-2.5 py-2 text-white/75">
                    <Package className="h-3.5 w-3.5" />
                    <span>Orders</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-control px-2.5 py-2 text-white/75">
                    <Ship className="h-3.5 w-3.5" />
                    <span>Shipments</span>
                  </div>
                </div>

                <div className="rounded-control border border-white/10 bg-white/5 p-2.5 text-[11px] text-white/75">
                  Tenant Isolated · Role Scoped
                </div>
              </div>

              {/* Mini Main Panel */}
              <div className="md:col-span-9 p-5 sm:p-7 bg-surface space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-text-muted uppercase tracking-wider">
                      Active Export Opportunity (Sample Illustration)
                    </p>
                    <h2 className="text-lg sm:text-xl font-bold text-text-primary mt-0.5">
                      Sample Importer GmbH · Germany
                    </h2>
                    <p className="text-xs text-text-secondary tabular-nums">
                      Quote #QT-204 · Incoterm FOB · Option A
                    </p>
                  </div>
                  <Badge variant="success">Approved Quote</Badge>
                </div>

                {/* Shipment Stepper Ribbon */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-control bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground">
                    1. Ready at Factory
                  </div>
                  <div className="rounded-control bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground">
                    2. Dispatched to Port
                  </div>
                  <div className="rounded-control border border-border bg-surface-muted px-3 py-2 text-center text-xs font-medium text-text-secondary">
                    3. Vessel Loaded
                  </div>
                </div>

                {/* Compact Trade Summary Table */}
                <div className="rounded-card border border-border bg-surface-subtle p-3.5 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-text-muted block text-[11px]">Shipment Ref</span>
                      <span className="font-semibold text-text-primary tabular-nums">SHP-204-A</span>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[11px]">Destination Port</span>
                      <span className="font-semibold text-text-primary">Hamburg, DE</span>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[11px]">Allocation</span>
                      <span className="font-semibold text-text-primary tabular-nums">1 x 40ft HC</span>
                    </div>
                    <div>
                      <span className="text-text-muted block text-[11px]">Payment Status</span>
                      <span className="font-semibold text-primary">Finance Verified</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Right Floating Portal Micro-Card */}
          <div className="hidden md:flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 shadow-popover absolute -bottom-1 end-0 z-20 max-w-[260px]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Globe2 className="h-4 w-4" />
            </div>
            <div className="text-start">
              <p className="text-xs font-bold text-text-primary leading-tight">
                Buyer Portal
              </p>
              <p className="text-[11px] text-text-secondary">
                Token-Scoped · EN / العربية RTL
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. End-to-End Platform Walkthrough (#workflow Bento Grid) */}
      <section id="workflow" className="container max-w-6xl space-y-10">
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <Badge variant="secondary">Complete Export Workflow</Badge>
          <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-text-primary">
            One Trade Desk From Booth Meeting to Paid Shipment
          </h2>
          <p className="text-sm sm:text-base text-text-secondary">
            Every workflow your export sales, logistics, and finance teams rely on — organized cleanly in one multi-tenant platform.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-start">
          {/* Card 1 */}
          <Card className="border-border bg-surface shadow-card flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Camera className="h-5 w-5" />
                </div>
                <Badge variant="success" className="text-[10px]">Step 1 · Field</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">
                60s Card Capture &amp; AI Review
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Snap exhibition business cards, preserve raw voice/text notes safely, extract multi-product buyer specs, and run manual duplicate checks before saving.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-control border border-border bg-surface-subtle p-2.5 text-[11px] text-text-secondary flex items-center justify-between">
                <span>AI Extraction Gate</span>
                <span className="font-semibold text-success">Human Approval</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 2 */}
          <Card className="border-border bg-surface shadow-card flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Layers className="h-5 w-5" />
                </div>
                <Badge variant="secondary" className="text-[10px]">Step 2 · Commercial</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">
                Quotations, Samples &amp; Artwork Locks
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Build multi-alternative FOB/CIF offers with locked internal costs, issue buyer-safe PDFs, track DHL/FedEx sample feedback, and freeze approved packaging files.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-control border border-border bg-surface-subtle p-2.5 text-[11px] text-text-secondary flex items-center justify-between">
                <span>Internal Margins</span>
                <span className="font-semibold text-primary">RBAC &amp; PDF Stripped</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 3 */}
          <Card className="border-border bg-surface shadow-card flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Ship className="h-5 w-5" />
                </div>
                <Badge variant="secondary" className="text-[10px]">Step 3 · Logistics</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">
                Export Orders &amp; 6-Milestone Shipments
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Convert accepted quotes into orders, allocate partial container shipments, and log transport milestones while preserving original planned dates and delay reasons.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-control border border-border bg-surface-subtle p-2.5 text-[11px] text-text-secondary flex items-center justify-between">
                <span>Date Audit Trail</span>
                <span className="font-semibold text-text-primary">Append-Only History</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 4 */}
          <Card className="border-border bg-surface shadow-card flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Landmark className="h-5 w-5" />
                </div>
                <Badge variant="outline" className="text-[10px]">Step 4 · Finance</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">
                Finance-Locked Payment Visibility
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Separate multi-currency ledgers (USD, EUR, SAR) distinguish customer-reported transfers from Finance-confirmed receipts with an immutable event log.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-control border border-border bg-surface-subtle p-2.5 text-[11px] text-text-secondary flex items-center justify-between">
                <span>Receipt Confirmation</span>
                <span className="font-semibold text-warning">Finance / Admin Only</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 5 */}
          <Card className="border-border bg-surface shadow-card flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Globe2 className="h-5 w-5" />
                </div>
                <Badge variant="success" className="text-[10px]">Portals &amp; RTL</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">
                Buyer Portal &amp; Full Arabic RTL
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Share private buyer links (<code>/portal/[token]</code>) showing only approved quotes, artworks, samples, and milestones, with one-click EN / العربية RTL switching.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-control border border-border bg-surface-subtle p-2.5 text-[11px] text-text-secondary flex items-center justify-between">
                <span>Buyer Access</span>
                <span className="font-semibold text-success">Zero Internal Notes</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 6 */}
          <Card className="border-border bg-surface shadow-card flex flex-col justify-between">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
                  <Mail className="h-5 w-5" />
                </div>
                <Badge variant="outline" className="text-[10px]">Growth &amp; Sync</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">
                Follow-Up Drafts &amp; Optional Gmail Connect
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Prepare buyer-ready email and WhatsApp drafts for human review and manual send by default. Admins can optionally enable Gmail connection when configured.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-control border border-border bg-surface-subtle p-2.5 text-[11px] text-text-secondary flex items-center justify-between">
                <span>Outreach Gate</span>
                <span className="font-semibold text-primary">Opt-In Required</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 3. Architecture & Governance Trust Strip */}
      <section className="container max-w-6xl space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-start">
          <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-control bg-primary/10 text-primary">
                <UserCheck className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-bold text-text-primary">
                Human-Triggered Sending Only
              </h3>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              AI assists with card extraction and approved Knowledge drafting, but never modifies prices, moves deal stages, or emails buyers without explicit staff action.
            </p>
          </div>

          <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-control bg-primary/10 text-primary">
                <ShieldCheck className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-bold text-text-primary">
                No Web Scraping or Spam Blasts
              </h3>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Buyer Discovery requires authorized trade provider credentials or verified manifests, enforces human duplicate choice, and blocks non-opted-in contacts from campaigns.
            </p>
          </div>

          <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-control bg-primary/10 text-primary">
                <Database className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-bold text-text-primary">
                PostgreSQL RLS Tenant Isolation
              </h3>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              Every query runs inside authenticated organization policies with composite tenant foreign keys, private signed storage URLs, and ephemeral AI processing (<code>store: false</code>).
            </p>
          </div>
        </div>
      </section>

      {/* 4. Bottom CTA */}
      <section className="container max-w-5xl text-center">
        <div className="rounded-panel border border-border bg-[#142A43] text-white p-8 md:p-14 space-y-6 shadow-modal">
          <div className="inline-flex items-center gap-2 rounded-pill border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#7CE5DE]">
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>Ready for Field &amp; Head-Office Deployment</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Ready to Run Your Export Desk on Dex AI?
          </h2>
          <p className="text-xs sm:text-base text-white/80 max-w-xl mx-auto leading-relaxed">
            Schedule a guided walkthrough with our solutions team or inspect workspace tiers tailored to your export operation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/contact"
              className={buttonVariants({
                size: "lg",
                className: "font-semibold shadow-sm rounded-pill",
              })}
            >
              Request a Product Walkthrough
              <ArrowRight className="ms-2 h-4 w-4 rtl:rotate-180" />
            </Link>
            <Link
              href="/pricing"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "rounded-pill border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white",
              })}
            >
              View Pricing Tiers
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
