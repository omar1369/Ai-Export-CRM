import * as React from "react";
import { cn } from "@/lib/utils";

export interface BrandPlaceholderProps {
  collapsed?: boolean;
  className?: string;
}

/**
 * Brand placeholder displaying the working title "AI Export CRM".
 * In compliance with project rules, this uses a working mark only and does not claim to be the final brand asset.
 */
export function BrandPlaceholder({ collapsed = false, className }: BrandPlaceholderProps) {
  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      {/* Geometric SVG Monogram Placeholder */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary text-primary-foreground font-bold shadow-sm">
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* Abstract Globe & Trade Flow Lines */}
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a14 14 0 0 1 0 18" />
          <path d="M12 3a14 14 0 0 0 0 18" />
        </svg>
      </div>

      {!collapsed && (
        <div className="flex flex-col text-start">
          <span className="text-sm font-bold tracking-tight text-text-primary leading-tight flex items-center gap-1.5">
            AI Export CRM
            <span className="text-[10px] font-normal uppercase tracking-wider text-text-muted px-1.5 py-0.2 rounded-pill bg-surface-muted border border-border">
              Draft
            </span>
          </span>
          <span className="text-[11px] text-text-secondary">
            Global Trade Desk
          </span>
        </div>
      )}
    </div>
  );
}
