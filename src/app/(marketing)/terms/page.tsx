import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";

export const metadata = constructMetadata({
  title: "Terms of Service",
  description:
    "Commercial terms, tenant user responsibilities, and acceptable use guidelines for AI Export CRM.",
  path: "/terms",
});

export default function TermsOfServicePage() {
  return (
    <div className="py-12 sm:py-16 lg:py-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Tag */}
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="outline">Legal Agreement</Badge>
          <span className="text-xs text-text-muted">Version 1.0 (Pre-launch Architecture Draft)</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-text-primary">
          Terms of Service
        </h1>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          The legal and operational terms governing access to and usage of the AI Export CRM multi-tenant software platform.
        </p>

        {/* Legal Review Placeholder Alert */}
        <Alert variant="warning" className="my-8">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Pre-Launch Operational Draft & Counsel Review Notice</AlertTitle>
          <AlertDescription>
            These terms represent the operational contract structure and liability allocations of the platform. Final binding agreements are customized and executed per organizational order form prior to production deployment.
          </AlertDescription>
        </Alert>

        {/* Terms Body */}
        <div className="space-y-10 text-text-secondary text-sm sm:text-base leading-relaxed">
          {/* Section 1 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              1. Platform Purpose & Scope of Service
            </h2>
            <p>
              AI Export CRM provides a cloud-hosted, multi-tenant software system designed for commercial export teams to manage trade contacts, capture exhibition interactions, log pipeline milestones, and generate assistive trade documentation.
            </p>
            <p>
              The platform does not provide legal, customs brokerage, maritime insurance, or currency hedging advice. Export contracts and commercial commitments are solely between the tenant organization and its buyers.
            </p>
          </section>

          {/* Section 2 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              2. Accounts & Tenant Administration
            </h2>
            <ul className="list-disc list-inside space-y-2 ps-2">
              <li>
                <strong className="text-text-primary">Tenant Organizations:</strong> Accounts are provisioned for verified commercial entities. Each organization designates at least one Administrator responsible for user seat allocation and access permissions.
              </li>
              <li>
                <strong className="text-text-primary">Role Responsibilities:</strong> Employees may view organization contacts and edit assigned contacts; Managers and Admins oversee cross-team records under the established permission matrix.
              </li>
              <li>
                <strong className="text-text-primary">Credential Security:</strong> Users are responsible for safeguarding login credentials and ensuring multi-factor authentication where enabled.
              </li>
            </ul>
          </section>

          {/* Section 3 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              3. Human Verification & AI Assistive Disclaimers
            </h2>
            <div className="rounded-control border border-border bg-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-text-primary font-semibold">
                <CheckCircle2 className="h-5 w-5 text-accent" />
                Human-in-the-Loop Requirement
              </div>
              <p className="text-sm">
                All artificial intelligence capabilities (including OCR card extraction, audio note structuring, and email draft generation) are assistive tools designed to increase speed.
              </p>
              <p className="text-sm text-text-primary font-medium">
                The exporting company and its representatives retain sole legal responsibility for verifying all numbers, prices, specifications, Incoterms, payment terms, and email texts before sending them to clients.
              </p>
              <p className="text-xs text-text-muted">
                The platform does not send emails automatically, does not execute contracts, and does not alter financial ledgers without human initiation.
              </p>
            </div>
          </section>

          {/* Section 4 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              4. Acceptable Use Policy
            </h2>
            <p>Users and tenant organizations agree not to:</p>
            <ul className="list-disc list-inside space-y-2 ps-2">
              <li>Attempt to circumvent tenant isolation, database RLS policies, or authentication barriers.</li>
              <li>Use the platform to store or distribute prohibited goods, sanctioned trade documentation, or unlawful content.</li>
              <li>Conduct unauthorized automated scraping, penetration testing, or denial-of-service simulations against the platform infrastructure.</li>
              <li>Input forged credentials or use another organization’s proprietary access tokens.</li>
            </ul>
          </section>

          {/* Section 5 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              5. Intellectual Property & Customer Ownership
            </h2>
            <p>
              The customer retains all title, ownership, and intellectual property rights in and to all data, documents, contacts, and trade records uploaded or entered into the CRM. AI Export CRM claims zero ownership over your proprietary customer lists or negotiated trade terms.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              6. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted by applicable law, AI Export CRM and its operators shall not be liable for any indirect, incidental, consequential, or punitive damages, including loss of profits, lost export shipments, customs delays, or commercial dispute liabilities arising from trade negotiations.
            </p>
          </section>

          {/* Section 7 */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              7. Inquiries Regarding Commercial Terms
            </h2>
            <p>
              For questions regarding Master Service Agreements, enterprise SLAs, or customized compliance schedules:
            </p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-hover underline underline-offset-4"
              >
                Request Enterprise Terms & Order Form
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
