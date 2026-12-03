import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { getPlatformSiteContent } from "@/lib/services/platform-content";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = constructMetadata({
  title: "Privacy Policy",
  description:
    "Data privacy commitments, multi-tenant isolation standards, and zero AI training principles of Dex AI.",
  path: "/privacy",
});

export default async function PrivacyPolicyPage() {
  const doc = await getPlatformSiteContent("privacy");

  return (
    <div className="py-12 sm:py-16 lg:py-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 mb-4">
          <Badge variant="outline">Legal &amp; Governance</Badge>
          <span className="text-xs text-text-muted">{doc.versionLabel}</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-text-primary">
          {doc.title}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-text-secondary leading-relaxed">
          {doc.subtitle}
        </p>

        {doc.showDraftNotice && doc.draftNoticeBody && (
          <Alert variant="warning" className="my-8">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{doc.draftNoticeTitle || "Governance Review Notice"}</AlertTitle>
            <AlertDescription>{doc.draftNoticeBody}</AlertDescription>
          </Alert>
        )}

        <div className="mt-8 space-y-10 text-text-secondary text-sm sm:text-base leading-relaxed">
          {doc.sections.map((section, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, pIdx) => (
                <p key={pIdx}>{p}</p>
              ))}
            </section>
          ))}

          <section className="space-y-3 pt-4 border-t border-border">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-text-primary">
              Privacy Inquiries &amp; Contact
            </h2>
            <p>
              To submit a data access request, request tenant deletion, or ask architectural compliance questions, please contact our team:
            </p>
            <div className="pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-hover underline underline-offset-4"
              >
                Contact Data Governance &amp; Privacy Desk
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
