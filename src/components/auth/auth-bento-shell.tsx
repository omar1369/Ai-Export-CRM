import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Globe2, Lock, ShieldCheck, Ship, Users } from "lucide-react";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { cn } from "@/lib/utils";

export interface AuthBentoShellProps {
  mode: "login" | "register" | "recovery" | "invite";
  showAuthTabs?: boolean;
  headline: string;
  children: React.ReactNode;
}

export function AuthBentoShell({
  mode,
  showAuthTabs = false,
  headline,
  children,
}: AuthBentoShellProps) {
  const isOnboardingVariant = mode === "register" || mode === "invite";

  return (
    <div
      className="min-h-screen flex flex-col justify-center bg-[#F5F3ED] px-4 py-8 sm:px-6 lg:px-8 relative overflow-hidden"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(20, 42, 67, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(20, 42, 67, 0.04) 1px, transparent 1px)",
        backgroundSize: "56px 56px",
      }}
    >
      {/* Subtle radial glow behind center Bento container */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-[460px] w-[720px] rounded-full bg-[#168C85]/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-[980px] mx-auto space-y-4">
        {/* Top Navigation Back Link */}
        <div className="flex items-center justify-between px-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>Back to Dex AI Home</span>
          </Link>
        </div>

        {/* Elevated Bento Outer Frame */}
        <div className="rounded-[24px] border border-border bg-surface p-2.5 sm:p-3 shadow-modal grid grid-cols-1 lg:grid-cols-12 gap-2">
          {/* Left Deep Maritime Navy Showcase Panel */}
          <div className="lg:col-span-5 rounded-[18px] bg-[#142A43] text-white p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden min-h-[220px] lg:min-h-[520px]">
            {/* Subtle Architectural Grid Accent */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
              viewBox="0 0 400 520"
              fill="none"
            >
              <circle cx="240" cy="280" r="190" stroke="#203D59" strokeWidth="1.2" />
              <circle cx="240" cy="280" r="130" stroke="#203D59" strokeWidth="1" />
              <line x1="0" y1="280" x2="400" y2="280" stroke="#203D59" strokeWidth="1" />
              <line x1="240" y1="0" x2="240" y2="520" stroke="#203D59" strokeWidth="1" />
            </svg>

            <div className="relative z-10 space-y-6">
              <Link href="/" className="inline-block">
                <BrandPlaceholder inverse />
              </Link>

              <h2 className="text-2xl sm:text-[28px] font-bold tracking-tight leading-tight text-white">
                {headline}
              </h2>
            </div>

            {/* Live Miniature Trade Desk Showcase Card */}
            <div className="relative z-10 my-6 hidden sm:block">
              {isOnboardingVariant ? (
                <div className="rounded-[14px] border border-white/15 bg-[#203D59]/80 p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white leading-snug">
                      Workspace Provisioned · Admin + Manager + Finance + Sales
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-pill bg-[#168C85]/25 border border-[#168C85]/50 px-2.5 py-0.5 text-[11px] font-medium text-[#7CE5DE]">
                      60s Capture
                    </span>
                    <span className="inline-flex items-center rounded-pill bg-[#168C85]/25 border border-[#168C85]/50 px-2.5 py-0.5 text-[11px] font-medium text-[#7CE5DE]">
                      Multi-Currency Ledger
                    </span>
                    <span className="inline-flex items-center rounded-pill bg-[#168C85]/25 border border-[#168C85]/50 px-2.5 py-0.5 text-[11px] font-medium text-[#7CE5DE]">
                      Buyer Portal
                    </span>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[11px] text-white/75">
                    <Users className="h-3.5 w-3.5 text-[#7CE5DE]" />
                    <span>Role-scoped organization seats ready on launch</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-[14px] border border-white/15 bg-[#203D59]/80 p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2 text-xs text-white/90">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Ship className="h-3.5 w-3.5 text-[#7CE5DE]" />
                      Shipment #DEX-402
                    </span>
                    <span className="text-[11px] text-white/70">Hamburg → Port Said</span>
                  </div>
                  <div>
                    <span className="inline-flex items-center rounded-pill bg-[#25846B] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      4/6 Vessel Departed
                    </span>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-white/75">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#7CE5DE]" />
                      Buyer Portal
                    </span>
                    <span className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] text-white/90">
                      Token-Scoped
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Security & Localization Pills */}
            <div className="relative z-10 flex flex-wrap items-center gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/85">
                <Lock className="h-3 w-3 text-[#7CE5DE]" />
                PostgreSQL RLS Isolated
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/85">
                <Globe2 className="h-3 w-3 text-[#7CE5DE]" />
                EN / العربية RTL
              </span>
            </div>
          </div>

          {/* Right White Form Pane */}
          <div className="lg:col-span-7 flex flex-col justify-center px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
            {showAuthTabs && (
              <div className="mx-auto mb-6 grid w-full max-w-xs grid-cols-2 rounded-pill border border-border bg-surface-muted p-1">
                <Link
                  href="/login"
                  className={cn(
                    "rounded-pill py-1.5 text-center text-xs font-semibold transition-all",
                    mode === "login"
                      ? "bg-surface text-text-primary shadow-subtle"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className={cn(
                    "rounded-pill py-1.5 text-center text-xs font-semibold transition-all",
                    mode === "register"
                      ? "bg-surface text-text-primary shadow-subtle"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  Create Workspace
                </Link>
              </div>
            )}

            <div className="w-full max-w-md mx-auto">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
