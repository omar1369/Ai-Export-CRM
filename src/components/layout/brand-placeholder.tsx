import * as React from "react";
import { cn } from "@/lib/utils";

export interface BrandPlaceholderProps {
  collapsed?: boolean;
  inverse?: boolean;
  className?: string;
}

/**
 * Official Dex AI Brand Lockup (Option 3 — Maritime Port & Horizon App Badge)
 * Styled in Deep Navy (#142A43) and Teal (#168C85) on Global Trade Desk surfaces.
 */
export function BrandPlaceholder({
  collapsed = false,
  inverse = false,
  className,
}: BrandPlaceholderProps) {
  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      {/* Option 3 Maritime Port & Horizon Rounded-Square Emblem */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-[#142A43] shadow-sm overflow-hidden">
        <svg
          className="h-9 w-9"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <rect width="64" height="64" rx="14" fill="#142A43" />
          <circle cx="32" cy="32" r="21" fill="#168C85" />
          {/* Stylized Port Skyline */}
          <path d="M15 28h4v-7h3.5v7H25v-10h4v10h4" fill="#142A43" />
          <path d="M11 32.5h22l-2 3.2H11z" fill="#FFFFFF" />
          {/* Cresting Horizon Wave */}
          <path
            d="M35.5 15.5c9 3.6 13.5 13 10 22.2-2.7 7.2-10 11.5-17.8 11.2 6.2-2 10.8-7.4 10.8-13.8 0-6.8-4.6-12.1-11-13.4l8-6.2z"
            fill="#FFFFFF"
          />
          <path
            d="M11 40.5c7.8-4.8 18.5-2.8 27.2 3.4 4.8 3.3 10.2 4 14 2.4-4.8 4.4-11.6 5.6-18 2.7-8-3.6-16-5.2-23.2-2.4v-6.1z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {!collapsed && (
        <div className="flex flex-col text-start">
          <span
            className={cn(
              "text-sm font-bold tracking-tight leading-tight",
              inverse ? "text-white" : "text-text-primary"
            )}
          >
            Dex AI
          </span>
          <span
            className={cn(
              "text-[11px]",
              inverse ? "text-white/75" : "text-text-secondary"
            )}
          >
            Global Trade Desk
          </span>
        </div>
      )}
    </div>
  );
}
