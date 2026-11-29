import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createMarketingMetadata } from "@/lib/metadata";
import {
  Camera,
  Sparkles,
  Mail,
  Kanban,
  Users,
  Clock,
  Building2,
  Lock,
  ArrowRight,
  Globe2,
  FileCheck2,
  Send,
  SearchCheck,
  Languages,
} from "lucide-react";

export const metadata = createMarketingMetadata({
  title: "Features & Capabilities — MVP vs Future Roadmap",
  description:
    "Explore the complete capabilities of AI Export CRM, including mobile business card capture, buyer specification structuring, and our validated future roadmap.",
  path: "/features",
});

export default function FeaturesPage() {
  return (
    <div className="flex flex-col space-y-16 md:space-y-24 py-12 md:py-16">
      {/* 1. Header */}
      <section className="container max-w-5xl text-center space-y-4">
        <Badge variant="info">Comprehensive Product Scope</Badge>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-text-primary">
          Features Built for Field Export Teams
        </h1>
        <p className="text-sm sm:text-base md:text-lg text-text-secondary max-w-3xl mx-auto leading-relaxed">
          We maintain absolute transparency regarding what is functional in our initial release versus capabilities planned for our future roadmap.
        </p>
      </section>

      {/* 2. Available in Initial Release (MVP) */}
      <section className="container max-w-6xl space-y-8">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-text-primary flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-success" />
              Available in Initial Release (MVP)
            </h2>
            <p className="text-xs text-text-secondary mt-1">
              Fully designed, tested, and operational capabilities in the active platform.
            </p>
          </div>
          <Badge variant="success">8 Core Modules</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-start">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Camera className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Mobile Quick Lead Capture</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Capture business cards via your phone&apos;s camera with private cloud storage. Record unstructured notes with local checkpoints that preserve your work through network interruptions.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Sparkles className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Structured Meeting Organization</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Transforms conversational notes into structured packaging formats, container counts (FCL/LCL), frequency, private-label needs, and target prices. Missing facts remain null.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Mail className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Grounded Email Follow-up Drafting</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Generates professional follow-up email drafts based strictly on approved CRM facts. Emails are copied or launched in your mail client. Sent and reply statuses are manually recorded.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Users className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Permission Model B</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Employees can read all organization contacts to prevent overlapping outreach, but edit only their assigned contacts. Managers and Admins manage all records and assignments.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Kanban className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">7-Stage Export Pipeline</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Track opportunities across Lead, Initial Contact, Requirements Defined, Quotation Sent, Sample Sent, Negotiation, and Closed Won/Lost with an immutable append-only audit trail.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Clock className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Timezone-Aware Follow-up Center</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Command center grouping tasks into Today, Upcoming, Overdue, and Waiting. Task overdue evaluations adjust automatically to the assignee&apos;s local timezone.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Building2 className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Accounts & Multi-Contact Linking</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Associate multiple contacts (e.g., Purchasing Director, Logistics Coordinator) with a single external company and link them to deals via junction tables.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Lock className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Duplicate Lead Detection</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Flags potential duplicate contacts during review by normalized email and phone. The system prompts for human review; it never auto-merges records silently.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <FileCheck2 className="h-6 w-6 text-primary" />
                <Badge variant="success" className="text-[10px]">Included in MVP</Badge>
              </div>
              <CardTitle className="text-base">Mandatory Human Approval</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Generative AI never writes directly to production CRM tables. Extracted facts are reviewed and explicitly approved by the sales rep before database commit.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* 3. Future Roadmap (Clearly Marked as NOT in MVP) */}
      <section className="container max-w-6xl space-y-8">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-text-primary flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-accent" />
              Future Roadmap (Not Included in MVP)
            </h2>
            <p className="text-xs text-text-secondary mt-1">
              Planned future capabilities subject to user validation and pilot customer feedback.
            </p>
          </div>
          <Badge variant="secondary">Post-MVP Roadmap</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-start">
          <Card className="border-dashed bg-surface-subtle/50">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Send className="h-6 w-6 text-text-muted" />
                <Badge variant="outline" className="text-[10px]">Post-MVP</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">Gmail & Outlook Synchronization</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Two-way email synchronization via authorized OAuth integrations to track sent emails and incoming replies automatically within contact timelines.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-dashed bg-surface-subtle/50">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <SearchCheck className="h-6 w-6 text-text-muted" />
                <Badge variant="outline" className="text-[10px]">Post-MVP</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">Verified Buyer Discovery</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Targeted discovery tools to search international customs databases and verified distributor directories matching your specific Harmonized System (HS) codes.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-dashed bg-surface-subtle/50">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Languages className="h-6 w-6 text-text-muted" />
                <Badge variant="outline" className="text-[10px]">Post-MVP</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">Full Arabic UI & RTL Experience</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Our code architecture uses CSS logical properties and structured translation dictionaries; full Arabic UI toggle will launch upon translation review.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-dashed bg-surface-subtle/50">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <FileCheck2 className="h-6 w-6 text-text-muted" />
                <Badge variant="outline" className="text-[10px]">Post-MVP</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">Quotation & Proforma PDF Generation</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Automated generation of standardized proforma invoices, commercial packing lists, and export quotations directly from buyer requirement specs.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-dashed bg-surface-subtle/50">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Globe2 className="h-6 w-6 text-text-muted" />
                <Badge variant="outline" className="text-[10px]">Post-MVP</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">Sample Shipment Tracking</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Air cargo and courier tracking integration (DHL, FedEx, Aramex) to monitor sample shipments sent to prospective international buyers.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="border-dashed bg-surface-subtle/50">
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <Mail className="h-6 w-6 text-text-muted" />
                <Badge variant="outline" className="text-[10px]">Post-MVP</Badge>
              </div>
              <CardTitle className="text-base text-text-primary">Outreach Campaigns with Consent</CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Structured exhibition follow-up campaigns with recipient opt-out handling and compliance guards. (Unsolicited cold outreach remains excluded).
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* 4. Bottom CTA */}
      <section className="container max-w-4xl text-center pt-8">
        <div className="p-8 rounded-panel border border-border bg-surface space-y-4">
          <h3 className="text-xl md:text-2xl font-bold text-text-primary">
            Want to See the Field Workflow in Action?
          </h3>
          <p className="text-xs sm:text-sm text-text-secondary max-w-xl mx-auto">
            Book a 15-minute product demonstration with our engineering team to evaluate how the platform fits your sales operation.
          </p>
          <div className="pt-2">
            <Link href="/contact">
              <Button size="lg" className="font-semibold shadow-sm">
                Request Product Demo
                <ArrowRight className="ms-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
