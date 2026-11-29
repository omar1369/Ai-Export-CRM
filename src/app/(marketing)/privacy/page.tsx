import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck, Lock, AlertTriangle, ArrowRight } from "lucide-react";

export const metadata = constructMetadata({
  title: "Privacy Policy",
  description:
    "Data privacy commitments, multi-tenant isolation standards, and zero AI training principles of AI Export CRM.",
  path: "/privacy",
});

export default function PrivacyPolicyPage() {
  return (
    <div className="py-12 sm:py-16 lg:py-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb / Top label */}
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="outline">Legal & Governance</Badge>
          <span className="text-xs text-text-muted">Version 1.0 (Pre-launch Architecture Draft)</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-text-primary">
          Privacy Policy & Data Protection
        </h1>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          How AI Export CRM collects, processes, and protects confidential international trade information, customer records, and employee interactions.
        </p>

        {/* Notice of Legal Review Placeholder */}
        <Alert variant="warning" className="my-8">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Pre-Launch Operational Draft & Counsel Review Notice</AlertTitle>
          <AlertDescription>
            This document outlines the architectural and engineering data-handling principles enforced by the application. Final formal legal terms are undergoing jurisdiction-specific regulatory review prior to commercial availability.
          </AlertDescription>
        </Alert>

        {/* Policy Body */}
        <div className="space-y-10 text-text-secondary text-sm sm:text-base leading-relaxed">
          {/* Section 1 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              1. Multi-Tenant Architectural Isolation
            </h2>
            <p>
              AI Export CRM is designed from the database layer upwards as a strict multi-tenant system. Every trade contact, meeting note, audio transcript, and pipeline stage is cryptographically scoped to your organization’s unique tenant identifier.
            </p>
            <p>
              We enforce PostgreSQL Row-Level Security (RLS) on all queries. Neither other tenant organizations nor unauthorized users can read, query, or mutate your company’s trade secrets, pricing agreements, or buyer relationships.
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              2. Information We Collect
            </h2>
            <p>We process data solely to provide and operate the CRM service:</p>
            <ul className="list-disc list-inside space-y-2 ps-2">
              <li>
                <strong className="text-text-primary">Account Identifiers:</strong> Work email, user full name, encrypted credentials, and assigned role (Admin, Manager, or Employee).
              </li>
              <li>
                <strong className="text-text-primary">Trade & Contact Records:</strong> Buyer names, phone numbers, WhatsApp handles, company names, destination countries, Incoterms, ports, and payment terms entered by your team.
              </li>
              <li>
                <strong className="text-text-primary">Exhibition & Meeting Raw Inputs:</strong> Business card images, quick voice memos, and typed notes captured by sales representatives.
              </li>
              <li>
                <strong className="text-text-primary">System Telemetry & Audit Logs:</strong> Access timestamps, IP addresses for rate limiting and security detection, and error diagnostics.
              </li>
            </ul>
          </section>

          {/* Section 3 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              3. Zero Foundation-Model Training Policy
            </h2>
            <Card className="border-border bg-surface p-4 sm:p-5">
              <CardContent className="p-0 space-y-2">
                <p className="text-text-primary font-medium">
                  We guarantee that your trade data is NEVER used to train, retrain, or improve public or proprietary foundation AI models.
                </p>
                <p className="text-xs sm:text-sm text-text-secondary">
                  When our AI pipeline processes a business card photo, transcribes meeting audio, or proposes an email response, data is transmitted strictly via enterprise zero-data-retention APIs under stateless execution parameters.
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Section 4 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              4. Preservation of Original User Data
            </h2>
            <p>
              In our system, AI outputs are treated strictly as assistive proposals. The application permanently preserves your original typed notes, captured image files, and raw transcripts. An AI summary never overwrites or destructively replaces the human source record.
            </p>
          </section>

          {/* Section 5 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              5. Encryption & Storage Security
            </h2>
            <p>
              All customer communications and data in transit are encrypted using Transport Layer Security (TLS 1.3). All persistent data, database backups, and stored assets are encrypted at rest using industry-standard AES-256 encryption.
            </p>
            <p>
              We do not store plain-text passwords. Authentication credentials are managed through cryptographic hashing algorithms.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              6. Data Ownership, Export & Deletion Rights
            </h2>
            <p>
              Your organization retains full legal and intellectual property ownership over all records created in the platform. Tenant administrators may request a full export of their organization’s database records in standard structured formats (JSON/CSV) or request complete tenant deletion upon contract termination.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              7. Privacy Inquiries & Contact
            </h2>
            <p>
              To submit a data access request, request tenant deletion, or ask architectural compliance questions, please contact our data governance team via our inquiry form:
            </p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-hover underline underline-offset-4"
              >
                Contact Data Governance & Privacy Desk
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
