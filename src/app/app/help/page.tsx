import Link from "next/link";
import { redirect } from "next/navigation";
import {
  HelpCircle,
  CheckCircle2,
  Circle,
  ArrowRight,
  Mail,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth/authorization";
import { listKnowledgeItems } from "@/lib/services/knowledge";
import { listContacts } from "@/lib/services/contacts";
import { listDeals } from "@/lib/services/deals";
import { listQuotations } from "@/lib/services/quotations";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Help & Getting Started",
  description: "Setup checklist and quick tips for your export workspace.",
};

export default async function HelpPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [knowledge, contactsRes, dealsRes, quotes] = await Promise.all([
    listKnowledgeItems(orgId).catch(() => []),
    listContacts(orgId, { page: 1, limit: 1 }).catch(() => ({ total: 0 })),
    listDeals(orgId, { page: 1, limit: 1 }).catch(() => ({ total: 0 })),
    listQuotations(orgId).catch(() => []),
  ]);

  const steps = [
    {
      id: "product",
      title: "Add your first product or specification",
      description: "Add SKU specs, pack sizes, and certificates once so quotes and AI drafts stay accurate.",
      done: knowledge.length > 0,
      href: "/app/products",
      cta: "Open Products",
    },
    {
      id: "buyer",
      title: "Capture or import your first buyer",
      description: "Snap a business card photo in under 60 seconds or import a CSV buyer list.",
      done: contactsRes.total > 0,
      href: "/app/capture/new",
      cta: "Capture Lead",
    },
    {
      id: "deal",
      title: "Create a deal linked to a buyer",
      description: "Track every export opportunity from Brief through Sample, Quote, Order, Shipped, and Paid.",
      done: dealsRes.total > 0,
      href: "/app/pipeline",
      cta: "Open Deals",
    },
    {
      id: "quote",
      title: "Send an approved quote",
      description: "Build a quote with Incoterms and margins, approve it, then export the clean customer PDF.",
      done: quotes.some((q) => ["approved", "sent", "accepted"].includes(q.status)),
      href: "/app/quotations",
      cta: "Open Quotes",
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
          <HelpCircle className="h-6 w-6 text-primary" />
          Help &amp; Getting Started
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Complete these four steps to get your export workspace ready for daily follow-ups and quotes.
        </p>
      </div>

      {/* Getting Started Checklist */}
      <Card className="p-6 space-y-5 border-border bg-surface">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-text-primary">
              Workspace Setup Progress
            </h2>
            <p className="text-xs text-text-muted">
              {completedCount} of {steps.length} steps completed
            </p>
          </div>
          <Badge variant={completedCount === steps.length ? "success" : "info"}>
            {progressPct}%
          </Badge>
        </div>

        <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="divide-y divide-border border-t border-border">
          {steps.map((step) => (
            <div
              key={step.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                {step.done ? (
                  <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-5 w-5 text-text-muted shrink-0 mt-0.5" />
                )}
                <div>
                  <h3
                    className={`text-sm font-semibold ${
                      step.done ? "text-text-secondary line-through" : "text-text-primary"
                    }`}
                  >
                    {step.title}
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">{step.description}</p>
                </div>
              </div>

              <Link href={step.href} className="shrink-0">
                <Button
                  variant={step.done ? "outline" : "default"}
                  size="sm"
                  className="text-xs gap-1"
                >
                  {step.cta}
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </Card>

      {/* Support Card */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-border bg-surface-subtle">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Need help setting up?</h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Reach our team for onboarding, CSV formatting, or trade provider setup.
          </p>
        </div>
        <Link href="/contact">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            <Mail className="h-3.5 w-3.5" />
            Contact Support
          </Button>
        </Link>
      </Card>
    </div>
  );
}
