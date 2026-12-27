import * as React from "react";
import { Suspense } from "react";
import { constructMetadata } from "@/lib/metadata";
import { ContactForm } from "@/components/marketing/contact-form";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ShieldCheck, Clock, Mail, CheckCircle, FileText, Calendar, ExternalLink } from "lucide-react";

export const metadata = constructMetadata({
  title: "Contact Sales & Request a Quote",
  description:
    "Request custom commercial pricing, discuss private tenant hosting, or inquire about team onboarding for Dex AI.",
  path: "/contact",
});

function FormLoadingFallback() {
  return (
    <Card className="border-border bg-surface shadow-subtle p-6 space-y-4">
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <div className="space-y-4 pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-10 w-44" />
      </div>
    </Card>
  );
}

function getSafeDemoBookingUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_DEMO_BOOKING_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export default function ContactPage() {
  const bookingUrl = getSafeDemoBookingUrl();

  return (
    <div className="py-12 sm:py-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 mb-3">
            <Badge variant="outline">Enterprise & Team Inquiries</Badge>
            <span className="text-xs text-text-muted">Direct Solutions Team</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-text-primary">
            Speak With an Export Solutions Architect
          </h1>
          <p className="mt-4 text-lg text-text-secondary">
            Whether you are evaluating a 3-person trade desk or coordinating multi-country export operations across Gulfood, SIAL, and Anuga, we deliver tailored architecture plans and transparent commercial quotes.
          </p>
        </div>

        {/* 2-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Information & Trust Sidebar */}
          <div className="lg:col-span-5 space-y-6">
            <Card className="border-border bg-surface/50 shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-text-primary flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  Response SLA & Process
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-text-secondary">
                <p>
                  Every submission is reviewed by an experienced trade systems architect. We review your export regions, commodity type, and compliance constraints before responding.
                </p>
                <div className="rounded-control bg-canvas p-3 border border-border text-xs space-y-1.5 font-sans">
                  <div className="flex items-center gap-2 text-text-primary font-medium">
                    <CheckCircle className="h-3.5 w-3.5 text-success" />
                    Guaranteed 1 Business Day Response
                  </div>
                  <p className="text-text-muted">
                    No automated sales call bombardment. You receive a structured reply with technical and commercial documentation.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-surface/50 shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-text-primary flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  Privacy & Data Governance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-text-secondary">
                <ul className="space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
                    <span>Inquiry data is never shared with third-party brokers or data resellers.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
                    <span>Commercial notes and requirements are held in strict multi-tenant isolation.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
                    <span>Zero AI training on your trade volumes or commodity profiles.</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-border bg-surface/50 shadow-subtle">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-text-primary flex items-center gap-2">
                  <FileText className="h-4 w-4 text-accent" />
                  What We Can Scope
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-text-secondary space-y-2">
                <p>During the quotation review, we cover:</p>
                <ul className="space-y-1.5 text-xs">
                  <li className="flex items-center gap-2">
                    <span className="text-primary font-bold">•</span>
                    Team seat allocation and manager oversight permissions
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-primary font-bold">•</span>
                    Custom export fields (Incoterms, ports, HS codes, packaging units)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-primary font-bold">•</span>
                    Dedicated single-tenant environment isolation for enterprise compliance
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-primary font-bold">•</span>
                    Offline exhibition capture workflow training
                  </li>
                </ul>
              </CardContent>
            </Card>

            <div className="p-4 rounded-control border border-border bg-canvas text-xs text-text-muted flex items-start gap-2">
              <Mail className="h-4 w-4 shrink-0 text-primary mt-0.5" />
              <span>
                Need immediate procurement documentation or an NDA executed before sharing requirements? State this in the message field.
              </span>
            </div>
          </div>

          {/* Interactive Form with optional Live Demo Booking Calendar */}
          <div className="lg:col-span-7 space-y-6">
            {bookingUrl && (
              <Card className="border-primary/30 bg-primary/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary shrink-0">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-text-primary">
                      Book a Live 20-Minute Walkthrough
                    </h2>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Pick a time that works for your export team, or submit the inquiry form below.
                    </p>
                  </div>
                </div>
                <a
                  href={bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-control bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover whitespace-nowrap shrink-0"
                >
                  Open Calendar
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Card>
            )}
            <Suspense fallback={<FormLoadingFallback />}>
              <ContactForm />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
