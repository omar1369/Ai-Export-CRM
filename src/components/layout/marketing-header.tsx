"use client";

import * as React from "react";
import Link from "next/link";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";

export function MarketingHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-surface/90 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        {/* Brand Lockup */}
        <Link href="/" className="flex items-center gap-2">
          <BrandPlaceholder />
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-text-secondary">
          <Link
            href="/features"
            className="hover:text-text-primary transition-colors duration-fast"
          >
            Features
          </Link>
          <Link
            href="/pricing"
            className="hover:text-text-primary transition-colors duration-fast"
          >
            Pricing
          </Link>
          <Link
            href="/contact"
            className="hover:text-text-primary transition-colors duration-fast"
          >
            Contact
          </Link>
          <Link
            href="/design-system"
            className="text-xs px-2 py-0.5 rounded-pill bg-surface-muted border border-border hover:text-text-primary"
          >
            Design System
          </Link>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          <ThemeToggle />
          <Link href="/login">
            <Button variant="ghost" size="sm">
              Sign In
            </Button>
          </Link>
          <Link href="/contact">
            <Button size="sm">
              Request Demo
            </Button>
          </Link>
        </div>

        {/* Mobile Hamburger Trigger */}
        <div className="flex md:hidden items-center gap-2">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-border bg-surface px-4 py-4 space-y-3 animate-in slide-in-from-top-2 text-start">
          <nav className="flex flex-col space-y-2 text-sm font-medium text-text-primary">
            <Link
              href="/features"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-primary"
            >
              Features
            </Link>
            <Link
              href="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-primary"
            >
              Pricing
            </Link>
            <Link
              href="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-primary"
            >
              Contact
            </Link>
            <Link
              href="/design-system"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-xs text-text-secondary"
            >
              Component Showcase
            </Link>
          </nav>
          <div className="pt-3 border-t border-border flex flex-col gap-2">
            <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="outline" className="w-full justify-center">
                Sign In
              </Button>
            </Link>
            <Link href="/contact" onClick={() => setMobileMenuOpen(false)}>
              <Button className="w-full justify-center">
                Request Demo
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
