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
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-4 lg:px-6 overflow-x-clip">
        {/* Start Side: Search Trigger & Org Switcher */}
        <div className="flex items-center gap-2 lg:gap-3 min-w-0">
          <div className="min-w-0 max-w-[140px] sm:max-w-[200px]">
            <OrganizationSwitcher
              currentOrgId={currentOrgId}
              currentOrgName={currentOrgName}
              organizations={organizations}
            />
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex h-9 items-center gap-2 rounded-control border border-input bg-surface-muted/50 px-2.5 lg:px-3 text-xs text-text-muted hover:border-border-strong hover:text-text-primary transition-colors duration-fast w-36 lg:w-52 xl:w-64 text-start shrink-0"
            aria-label={dict.topbar.searchPlaceholder}
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 truncate">{dict.topbar.searchPlaceholder}</span>
            <kbd className="hidden xl:inline-flex h-4 items-center rounded border border-border bg-surface px-1 text-[10px] font-mono text-text-muted">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* End Side: Actions & Profile */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="md:hidden p-1.5 sm:p-2 rounded-control text-text-secondary hover:text-text-primary hover:bg-surface-muted"
            aria-label="Open search"
          >
            <Search className="h-4 w-4" />
          </button>

          <NotificationsPopover />

          <LocaleToggle />

          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {/* Quick Capture Primary CTA */}
          <Link href="/app/capture/new" prefetch={false} className="shrink-0">
            <Button size="sm" variant="default" className="hidden sm:flex items-center gap-1.5 font-semibold whitespace-nowrap">
              <Camera className="h-4 w-4" />
              <span>{dict.topbar.captureLead}</span>
            </Button>
            <Button size="icon" variant="default" className="sm:hidden h-8 w-8">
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
