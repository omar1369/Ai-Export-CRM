import * as React from "react";
import Link from "next/link";
import { constructMetadata } from "@/lib/metadata";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Lock, ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";

export const metadata = constructMetadata({
  title: "Workspace Sign In",
  description:
    "Secure multi-tenant workspace login for AI Export CRM team members.",
  path: "/login",
});

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-block mb-6">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md px-4">
        <Card className="border-border bg-surface shadow-subtle">
          <CardHeader className="text-center pb-4">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Lock className="h-6 w-6" />
            </div>
            <div className="inline-flex items-center justify-center gap-1.5 mb-1">
              <Badge variant="outline">Phase 3 Deployment</Badge>
            </div>
            <CardTitle className="font-serif text-2xl text-text-primary">
              Workspace Sign In
            </CardTitle>
            <CardDescription className="text-text-secondary text-sm">
              Multi-tenant authentication and invitation acceptance are actively being implemented in Phase 3.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-sm text-text-secondary">
            <div className="rounded-control border border-border bg-canvas p-4 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-text-primary">
                <ShieldCheck className="h-4 w-4 text-success" />
                Invitation-Only Workspace Access
              </div>
              <p className="text-text-muted">
                Each export organization operates in strict cryptographic isolation. User access is granted strictly through company domain invitation links issued by your organization administrator.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <Link href="/contact" className="w-full block">
                <Button variant="default" className="w-full">
                  Request Organization Workspace Setup
                  <ArrowRight className="ms-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/" className="w-full block">
                <Button variant="ghost" className="w-full">
                  <ArrowLeft className="me-2 h-4 w-4" />
                  Return to Home
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-text-muted">
          Need assistance with an existing pilot invitation? Contact your designated export solutions lead.
        </p>
      </div>
    </div>
  );
}
