"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Camera, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { GlobalSearchDialog } from "@/components/layout/global-search-dialog";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { OrganizationSwitcher } from "@/components/layout/organization-switcher";
import { ProfileDropdown } from "@/components/layout/profile-dropdown";
import { Role } from "@/lib/auth/authorization";
import { UserOrganizationItem } from "@/lib/services/organization";

interface CrmTopbarProps {
  userFullName?: string;
  email?: string;
  role?: Role;
  currentOrgId?: string;
  currentOrgName?: string;
  organizations?: UserOrganizationItem[];
}

export function CrmTopbar({
  userFullName = "Workspace User",
  email = "user@exportcompany.com",
  role = "employee",
  currentOrgId = "default-org",
  currentOrgName = "Export Workspace",
  organizations = [],
}: CrmTopbarProps) {
  const { dict } = useLocale();
  const [searchOpen, setSearchOpen] = React.useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-surface px-4 md:px-6">
        {/* Left Side: Search Trigger & Org Switcher */}
        <div className="flex items-center gap-3">
          <OrganizationSwitcher
            currentOrgId={currentOrgId}
            currentOrgName={currentOrgName}
            organizations={organizations}
          />

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden sm:flex h-9 items-center gap-2 rounded-control border border-input bg-surface-muted/50 px-3 text-xs text-text-muted hover:border-border-strong hover:text-text-primary transition-colors duration-fast w-48 sm:w-60 text-start"
            aria-label={dict.topbar.searchPlaceholder}
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 truncate">{dict.topbar.searchPlaceholder}</span>
            <kbd className="hidden sm:inline-flex h-4 items-center rounded border border-border bg-surface px-1 text-[10px] font-mono text-text-muted">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right Side: Actions & Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="sm:hidden p-2 rounded-control text-text-secondary hover:text-text-primary hover:bg-surface-muted"
            aria-label="Open search"
          >
            <Search className="h-4 w-4" />
          </button>

          <NotificationsPopover />

          <LocaleToggle />

          <ThemeToggle />

          {/* Quick Capture Primary CTA */}
          <Link href="/app/capture/new">
            <Button size="sm" variant="default" className="hidden sm:flex items-center gap-1.5 font-semibold">
              <Camera className="h-4 w-4" />
              <span>{dict.topbar.captureLead}</span>
            </Button>
            <Button size="icon" variant="default" className="sm:hidden h-9 w-9">
              <Plus className="h-4 w-4" />
            </Button>
          </Link>

          <ProfileDropdown
            fullName={userFullName}
            email={email}
            role={role}
          />
        </div>
      </header>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
