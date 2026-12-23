"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Sun,
  Camera,
  Kanban,
  Menu,
  Building2,
  FileText,
  Ship,
  Landmark,
  Package,
  BarChart3,
  Globe2,
  Settings,
  HelpCircle,
} from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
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

interface CrmMobileNavProps {
  role?: Role;
  isTradeProviderConfigured?: boolean;
}

export function CrmMobileNav({
  role = "employee",
  isTradeProviderConfigured = false,
}: CrmMobileNavProps) {
  const pathname = usePathname();
  const { dict } = useLocale();
  const [moreDrawerOpen, setMoreDrawerOpen] = React.useState(false);

  const visibleMain = getVisibleMainNavItems(role, { isTradeProviderConfigured });
  const visibleBottom = getVisibleBottomNavItems(role);

  const homeItem = visibleMain.find((i) => i.id === "home");
  const slotTwoItem =
    role === "finance"
      ? visibleMain.find((i) => i.id === "payments")
      : visibleMain.find((i) => i.id === "today");
  const slotFourItem =
    role === "finance"
      ? visibleMain.find((i) => i.id === "quotes")
      : visibleMain.find((i) => i.id === "deals");

  const primaryIds = new Set(
    [homeItem?.id, slotTwoItem?.id, slotFourItem?.id].filter(Boolean)
  );
  const drawerItems = [
    ...visibleMain.filter((i) => !primaryIds.has(i.id)),
    ...visibleBottom,
  ];

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-border bg-surface/95 backdrop-blur-md px-2 flex items-center justify-around select-none"
      >
        {/* Home */}
        {homeItem && (
          <Link
            href={homeItem.href}
            prefetch={false}
            className={cn(
              "flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium transition-colors",
              isNavItemActive(pathname, homeItem)
                ? "text-primary font-bold"
                : "text-text-secondary hover:text-text-primary"
            )}
          >
            <Home className="h-5 w-5 mb-0.5" />
            <span>{dict.nav[homeItem.navKey]}</span>
          </Link>
        )}

        {/* Today (or Payments for Finance) */}
        {slotTwoItem && (() => {
          const Icon = NAV_ICONS[slotTwoItem.id];
          return (
            <Link
              href={slotTwoItem.href}
              prefetch={false}
              className={cn(
                "flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium transition-colors",
                isNavItemActive(pathname, slotTwoItem)
                  ? "text-primary font-bold"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              <Icon className="h-5 w-5 mb-0.5" />
              <span>{dict.nav[slotTwoItem.navKey]}</span>
            </Link>
          );
        })()}

        {/* Elevated Center Quick Capture Button */}
        <Link
          href="/app/capture/new"
          prefetch={false}
          className="flex flex-col items-center justify-center -mt-5 mx-1"
          aria-label="Capture Lead"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-pill bg-primary text-primary-foreground shadow-popover hover:bg-primary-hover active:scale-95 transition-all">
            <Camera className="h-6 w-6" />
          </div>
          <span className="text-[10px] font-bold text-primary mt-1">
            {dict.topbar.captureLead}
          </span>
        </Link>

        {/* Deals (or Quotes for Finance) */}
        {slotFourItem && (() => {
          const Icon = NAV_ICONS[slotFourItem.id];
          return (
            <Link
              href={slotFourItem.href}
              prefetch={false}
              className={cn(
                "flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium transition-colors",
                isNavItemActive(pathname, slotFourItem)
                  ? "text-primary font-bold"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              <Icon className="h-5 w-5 mb-0.5" />
              <span>{dict.nav[slotFourItem.navKey]}</span>
            </Link>
          );
        })()}

        {/* More Menu Drawer Trigger */}
        <button
          type="button"
          onClick={() => setMoreDrawerOpen(true)}
          className="flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium text-text-secondary hover:text-text-primary transition-colors"
          aria-label="Open more menu"
        >
          <Menu className="h-5 w-5 mb-0.5" />
          <span>{dict.nav.more}</span>
        </button>
      </nav>

      {/* Mobile More Drawer (Role-Filtered, Prefetch Disabled) */}
      <Drawer
        open={moreDrawerOpen}
        onOpenChange={setMoreDrawerOpen}
        title={dict.nav.workspaceSection}
        description={dict.nav.more}
        position="bottom"
      >
        <div className="grid grid-cols-2 gap-3 pb-6">
          {drawerItems.map((item) => {
            const Icon = NAV_ICONS[item.id];
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                onClick={() => setMoreDrawerOpen(false)}
                className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
              >
                <Icon className="h-4 w-4 text-primary shrink-0" />
                <span className="truncate">{dict.nav[item.navKey]}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={async () => {
              setMoreDrawerOpen(false);
              await fetch("/api/auth/logout", { method: "POST" });
              window.location.href = "/login";
            }}
            className="col-span-2 flex items-center justify-center gap-2 p-3 rounded-control border border-border bg-danger/10 hover:bg-danger/20 text-xs font-semibold text-danger transition-colors"
          >
            <span>{dict.nav.signOut}</span>
          </button>
        </div>
      </Drawer>
    </>
  );
}
