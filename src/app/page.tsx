import Link from "next/link";
import { MarketingHeader } from "@/components/layout/marketing-header";
import { MarketingFooter } from "@/components/layout/marketing-footer";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Palette, ShieldCheck, Smartphone, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen">
      <MarketingHeader />

      <main className="flex-1 flex flex-col justify-center py-16 md:py-24">
        <div className="container max-w-5xl text-center space-y-8">
          {/* Phase 1 Badge */}
          <div className="inline-flex items-center gap-2">
            <Badge variant="info" className="px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5 me-1" />
              Phase 1: Repository Foundation & Design System Loaded
            </Badge>
          </div>

          {/* Hero Headline */}
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-text-primary max-w-4xl mx-auto leading-tight">
              Intelligent Relationship Desk for Export Teams
            </h1>
            <p className="text-base sm:text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
              Mobile-first business card capture, grounded meeting-note organization, and sales pipeline tracking for international food, textile, and manufacturing exporters.
            </p>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/design-system">
              <Button size="lg" className="font-semibold shadow-sm">
                <Palette className="me-2 h-4 w-4" />
                Explore Component Showcase
                <ArrowRight className="ms-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/app">
              <Button variant="outline" size="lg">
                Preview App Shell
              </Button>
            </Link>
          </div>

          {/* Foundation Highlights Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-10 text-start">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-2 text-primary">
                  <Palette className="h-5 w-5" />
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Tokens & Themes
                  </span>
                </div>
                <CardTitle>Token-Based Architecture</CardTitle>
                <CardDescription>
                  Decoupled semantic CSS variables supporting Light, Dark, and 3 candidate design previews without markup changes.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-2 text-primary">
                  <Smartphone className="h-5 w-5" />
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Mobile-First
                  </span>
                </div>
                <CardTitle>Accessible Layout Primitives</CardTitle>
                <CardDescription>
                  Full responsive coverage from 320px compact mobile to 1440px desktop with CSS logical properties for future RTL.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-2 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Enterprise Rigor
                  </span>
                </div>
                <CardTitle>Strict TypeScript & Next.js 15</CardTitle>
                <CardDescription>
                  Zero unverified any casts, strict ESLint enforcement, modern App Router patterns, and Vitest test coverage.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}
