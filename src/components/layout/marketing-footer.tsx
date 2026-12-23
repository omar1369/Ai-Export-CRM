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
            <p className="font-semibold text-text-primary text-xs uppercase tracking-wider">
              Product
            </p>
            <ul className="space-y-1">
              <li>
                <Link href="/#workflow" className="inline-flex min-h-6 items-center hover:text-text-primary">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="inline-flex min-h-6 items-center hover:text-text-primary">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-flex min-h-6 items-center hover:text-text-primary">
                  Request Demo
                </Link>
              </li>
            </ul>
          </div>

          {/* Capabilities */}
          <div className="space-y-2">
            <p className="font-semibold text-text-primary text-xs uppercase tracking-wider">
              Capabilities
            </p>
            <ul className="space-y-1.5 text-text-muted">
              <li>Tradeshow Lead Capture</li>
              <li>Buyer Requirement Specs</li>
              <li>Export Quotations &amp; PDFs</li>
              <li>Private Buyer Portals</li>
            </ul>
          </div>

          {/* Legal & Governance */}
          <div className="space-y-2">
            <p className="font-semibold text-text-primary text-xs uppercase tracking-wider">
              Legal
            </p>
            <ul className="space-y-1">
              <li>
                <Link href="/privacy" className="inline-flex min-h-6 items-center hover:text-text-primary">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-flex min-h-6 items-center hover:text-text-primary">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-text-muted">
          <p>© 2026 Dex AI. All rights reserved.</p>
          <p>Export Sales &amp; Trade Operations Platform</p>
        </div>
      </div>
    </footer>
  );
}
