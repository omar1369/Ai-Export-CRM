"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Camera,
  CalendarCheck2,
  Menu,
  Kanban,
  CheckSquare,
  Mail,
  Building2,
  Settings,
  BookOpen,
  FileSpreadsheet,
  PackageCheck,
  FileText,
  Layers,
  Package,
  Ship,
  Landmark,
  Send,
  Globe2,
} from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/i18n/locale-provider";

export function CrmMobileNav() {
  const pathname = usePathname();
  const { dict } = useLocale();
  const [moreDrawerOpen, setMoreDrawerOpen] = React.useState(false);

  const mainItems = [
    { title: dict.nav.dashboard, href: "/app", icon: LayoutDashboard },
    { title: dict.nav.contacts, href: "/app/contacts", icon: Users },
    {
      title: dict.nav.quickCapture,
      href: "/app/capture/new",
      icon: Camera,
      isCenterAction: true,
    },
    { title: dict.nav.followUps, href: "/app/follow-ups", icon: CalendarCheck2 },
  ];

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-border bg-surface/95 backdrop-blur-md px-2 flex items-center justify-around select-none"
      >
        {/* First 2 items */}
        {mainItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium transition-colors",
                isActive ? "text-primary font-bold" : "text-text-secondary hover:text-text-primary"
              )}
            >
              <Icon className="h-5 w-5 mb-0.5" />
              <span>{item.title}</span>
            </Link>
          );
        })}

        {/* Elevated Center Quick Capture Button */}
        <Link
          href="/app/capture/new"
          className="flex flex-col items-center justify-center -mt-5 mx-1"
          aria-label="Quick Lead Capture"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-pill bg-primary text-primary-foreground shadow-popover hover:bg-primary-hover active:scale-95 transition-all">
            <Camera className="h-6 w-6" />
          </div>
          <span className="text-[10px] font-bold text-primary mt-1">{dict.nav.quickCapture}</span>
        </Link>

        {/* Follow-ups item */}
        {mainItems.slice(3, 4).map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center flex-1 py-1 text-[10px] font-medium transition-colors",
                isActive ? "text-primary font-bold" : "text-text-secondary hover:text-text-primary"
              )}
            >
              <Icon className="h-5 w-5 mb-0.5" />
              <span>{item.title}</span>
            </Link>
          );
        })}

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

      {/* Mobile More Drawer */}
      <Drawer
        open={moreDrawerOpen}
        onOpenChange={setMoreDrawerOpen}
        title={dict.nav.workspaceSection}
        description={dict.nav.more}
        position="bottom"
      >
        <div className="grid grid-cols-2 gap-3 pb-6">
          <Link
            href="/app/pipeline"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Kanban className="h-4 w-4 text-primary" />
            <span>{dict.nav.pipeline}</span>
          </Link>
          <Link
            href="/app/tasks"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <CheckSquare className="h-4 w-4 text-primary" />
            <span>{dict.nav.tasks}</span>
          </Link>
          <Link
            href="/app/email-drafts"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Mail className="h-4 w-4 text-primary" />
            <span>{dict.nav.emailDrafts}</span>
          </Link>
          <Link
            href="/app/companies"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Building2 className="h-4 w-4 text-primary" />
            <span>{dict.nav.companies}</span>
          </Link>
          <Link
            href="/app/team"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Users className="h-4 w-4 text-primary" />
            <span>{dict.nav.teamSeats}</span>
          </Link>
          <Link
            href="/app/settings"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Settings className="h-4 w-4 text-text-secondary" />
            <span>{dict.nav.settings}</span>
          </Link>
          <Link
            href="/app/knowledge"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <BookOpen className="h-4 w-4 text-primary" />
            <span>{dict.nav.knowledge}</span>
          </Link>
          <Link
            href="/app/imports"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            <span>{dict.nav.csvImport}</span>
          </Link>
          <Link
            href="/app/samples"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <PackageCheck className="h-4 w-4 text-primary" />
            <span>{dict.nav.samples}</span>
          </Link>
          <Link
            href="/app/quotations"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <FileText className="h-4 w-4 text-primary" />
            <span>{dict.nav.quotations}</span>
          </Link>
          <Link
            href="/app/artworks"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Layers className="h-4 w-4 text-primary" />
            <span>{dict.nav.artworks}</span>
          </Link>
          <Link
            href="/app/orders"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Package className="h-4 w-4 text-primary" />
            <span>{dict.nav.orders}</span>
          </Link>
          <Link
            href="/app/shipments"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Ship className="h-4 w-4 text-primary" />
            <span>{dict.nav.shipments}</span>
          </Link>
          <Link
            href="/app/payments"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Landmark className="h-4 w-4 text-primary" />
            <span>{dict.nav.payments}</span>
          </Link>
          <Link
            href="/app/outreach"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Send className="h-4 w-4 text-primary" />
            <span>{dict.nav.outreach}</span>
          </Link>
          <Link
            href="/app/discovery"
            onClick={() => setMoreDrawerOpen(false)}
            className="flex items-center gap-2.5 p-3 rounded-control border border-border bg-surface-subtle hover:bg-surface-muted text-xs font-semibold text-text-primary"
          >
            <Globe2 className="h-4 w-4 text-primary" />
            <span>{dict.nav.discovery}</span>
          </Link>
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
