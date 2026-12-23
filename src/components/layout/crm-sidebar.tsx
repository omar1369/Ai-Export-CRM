"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Sun,
  Kanban,
  Building2,
  FileText,
  Ship,
  Landmark,
  Package,
  BarChart3,
  Globe2,
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Shield,
  LogOut,
} from "lucide-react";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { cn } from "@/lib/utils";
import { Role } from "@/lib/auth/permissions";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  NavIconKey,
  getVisibleBottomNavItems,
  getVisibleMainNavItems,
  isNavItemActive,
} from "@/lib/navigation/crm-nav";

const NAV_ICONS: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  home: Home,
  today: Sun,
  deals: Kanban,
  buyers: Building2,
  quotes: FileText,
  shipments: Ship,
  payments: Landmark,
  products: Package,
  reports: BarChart3,
  findBuyers: Globe2,
  settings: Settings,
  help: HelpCircle,
};

interface CrmSidebarProps {
  role?: Role;
  userFullName?: string;
  organizationName?: string;
  isTradeProviderConfigured?: boolean;
}

export function CrmSidebar({
  role = "employee",
  userFullName = "Workspace User",
  organizationName = "Export Workspace",
  isTradeProviderConfigured = false,
}: CrmSidebarProps) {
  const pathname = usePathname();
  const { dict } = useLocale();
  const [collapsed, setCollapsed] = React.useState(false);

  const initials =
    userFullName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "U";

  const roleLabel = dict.roles[role];
  const mainItems = getVisibleMainNavItems(role, { isTradeProviderConfigured });
  const bottomItems = getVisibleBottomNavItems(role);

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col border-e border-border bg-surface transition-all duration-medium z-30 select-none",
        collapsed ? "w-18" : "w-60 lg:w-64"
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-border">
        {!collapsed && (
          <Link
            href={role === "finance" ? "/app/payments" : "/app"}
            prefetch={false}
            className="flex flex-col gap-0.5 overflow-hidden"
          >
            <BrandPlaceholder />
            <span className="text-[10px] text-text-muted truncate font-medium">
              {organizationName}
            </span>
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "p-1.5 rounded-control text-text-muted hover:text-text-primary hover:bg-surface-muted transition-colors",
            collapsed && "mx-auto"
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          ) : (
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          )}
        </button>
      </div>

      {/* Primary Deal-Centric Navigation (Max 10 Items) */}
      <nav
        aria-label="Primary CRM Navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        {mainItems.map((item) => {
          const Icon = NAV_ICONS[item.id];
          const title = dict.nav[item.navKey];
          const isActive = isNavItemActive(pathname, item);

          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              className={cn(
                "flex items-center gap-3 px-2.5 py-2.5 rounded-control text-xs font-medium transition-colors duration-fast",
                isActive
                  ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                  : "text-text-secondary hover:bg-surface-muted hover:text-text-primary",
                collapsed && "justify-center px-0"
              )}
              title={collapsed ? title : undefined}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-primary-foreground" : "text-text-secondary"
                )}
              />
              {!collapsed && (
                <span className="flex-1 text-start truncate">{title}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Utility Links (Settings for Admin, Help for all) */}
      {bottomItems.length > 0 && (
        <div className="px-3 py-2.5 border-t border-border space-y-1">
          {bottomItems.map((item) => {
            const Icon = NAV_ICONS[item.id];
            const title = dict.nav[item.navKey];
            const isActive = isNavItemActive(pathname, item);

            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-control text-xs font-medium transition-colors duration-fast",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-primary",
                  collapsed && "justify-center px-0"
                )}
                title={collapsed ? title : undefined}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-primary-foreground" : "text-text-secondary"
                  )}
                />
                {!collapsed && (
                  <span className="flex-1 text-start truncate">{title}</span>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {/* User Footer / Role Indicator & Logout */}
      <div className="p-3 border-t border-border flex items-center justify-between">
        <div className="flex items-center gap-2.5 overflow-hidden text-start">
          <div className="h-8 w-8 rounded-pill bg-primary/10 border border-border text-primary font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-text-primary truncate">
                {userFullName}
              </p>
              <div className="flex items-center gap-1 text-[10px] text-text-muted truncate">
                <Shield className="h-3 w-3 text-primary shrink-0" />
                <span className="truncate">{roleLabel}</span>
              </div>
            </div>
          )}
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              window.location.href = "/login";
            }}
            className="p-1.5 rounded-control text-text-muted hover:text-danger hover:bg-surface-muted transition-colors"
            title={dict.nav.signOut}
            aria-label={dict.nav.signOut}
          >
            <LogOut className="h-4 w-4 rtl:rotate-180" />
          </button>
        )}
      </div>
    </aside>
  );
}
