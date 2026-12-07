import * as React from "react";
import Link from "next/link";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface-subtle text-text-secondary text-xs">
      <div className="container py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-start">
          {/* Brand Info */}
          <div className="md:col-span-1 space-y-3">
            <BrandPlaceholder />
            <p className="text-xs text-text-secondary leading-relaxed">
              An intelligent relationship management and trade desk platform engineered specifically for international export teams and manufacturers.
            </p>
          </div>

          {/* Product Links */}
          <div className="space-y-2">
            <h4 className="font-semibold text-text-primary text-xs uppercase tracking-wider">
              Product
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/#workflow" className="hover:text-text-primary">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-text-primary">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-text-primary">
                  Request Demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Solutions Links */}
          <div className="space-y-2">
            <h4 className="font-semibold text-text-primary text-xs uppercase tracking-wider">
              Solutions
            </h4>
            <ul className="space-y-1.5">
              <li>Tradeshow Lead Capture</li>
              <li>Buyer Requirement Specs</li>
              <li>Follow-up Email Grounding</li>
              <li>Multi-Tenant Isolation</li>
            </ul>
          </div>

          {/* Legal & Governance */}
          <div className="space-y-2">
            <h4 className="font-semibold text-text-primary text-xs uppercase tracking-wider">
              Legal
            </h4>
            <ul className="space-y-1.5">
              <li>
                <Link href="/privacy" className="hover:text-text-primary">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-text-primary">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-text-muted">
          <p>© 2026 Dex AI. All rights reserved.</p>
          <p>Built with Next.js App Router, Supabase &amp; Gemini.</p>
        </div>
      </div>
    </footer>
  );
}
