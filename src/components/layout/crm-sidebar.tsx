"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Camera,
  Users,
  Building2,
  CalendarCheck2,
  CheckSquare,
  Mail,
  Kanban,
  UsersRound,
  Settings,
  ChevronLeft,
  ChevronRight,
  Shield,
  Palette,
  LogOut,
} from "lucide-react";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  adminOnly?: boolean;
}

const mainNavItems: NavItem[] = [
  { title: "Dashboard", href: "/app", icon: LayoutDashboard },
  { title: "Quick Capture", href: "/app/capture/new", icon: Camera, badge: "AI" },
  { title: "Contacts", href: "/app/contacts", icon: Users },
  { title: "Companies", href: "/app/companies", icon: Building2 },
  { title: "Follow-ups", href: "/app/follow-ups", icon: CalendarCheck2 },
  { title: "Tasks", href: "/app/tasks", icon: CheckSquare },
  { title: "Email Drafts", href: "/app/email-drafts", icon: Mail },
  { title: "Pipeline", href: "/app/pipeline", icon: Kanban },
];

const adminNavItems: NavItem[] = [
  { title: "Team", href: "/app/team", icon: UsersRound, adminOnly: true },
  { title: "Settings", href: "/app/settings", icon: Settings },
  { title: "Design System", href: "/design-system", icon: Palette },
];

export function CrmSidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col border-e border-border bg-surface duration-standard transition-all select-none relative z-20 shrink-0",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-border">
        <Link href="/app" className="flex items-center overflow-hidden">
          <BrandPlaceholder collapsed={collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="p-1 rounded-button text-text-muted hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-ring"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation Groups */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Main Section */}
        <div className="space-y-1">
          {!collapsed && (
            <span className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-text-muted text-start block mb-1">
              CRM Workspace
            </span>
          )}
          {mainNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-control text-xs font-medium transition-colors duration-fast",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-primary",
                  collapsed && "justify-center px-0"
                )}
                title={collapsed ? item.title : undefined}
              >
                <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary-foreground" : "text-text-secondary")} />
                {!collapsed && (
                  <span className="flex-1 text-start truncate">{item.title}</span>
                )}
                {!collapsed && item.badge && (
                  <Badge variant={isActive ? "secondary" : "info"} className="text-[10px] py-0 px-1.5 h-4">
                    {item.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </div>

        {/* Administration Section */}
        <div className="space-y-1 pt-2 border-t border-border">
          {!collapsed && (
            <span className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-text-muted text-start block mb-1">
              Workspace Admin
            </span>
          )}
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-control text-xs font-medium transition-colors duration-fast",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-primary",
                  collapsed && "justify-center px-0"
                )}
                title={collapsed ? item.title : undefined}
              >
                <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary-foreground" : "text-text-secondary")} />
                {!collapsed && (
                  <span className="flex-1 text-start truncate">{item.title}</span>
                )}
              </Link>
            );
          })}
        </div>
      </div>

      {/* User Footer / Role Indicator & Logout */}
      <div className="p-3 border-t border-border flex items-center justify-between">
        <div className="flex items-center gap-2.5 overflow-hidden text-start">
          <div className="h-8 w-8 rounded-pill bg-surface-muted border border-border flex items-center justify-center font-bold text-xs text-text-primary shrink-0">
            OP
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-text-primary truncate">
                Workspace User
              </p>
              <div className="flex items-center gap-1 text-[10px] text-text-muted">
                <Shield className="h-3 w-3 text-info" />
                <span>Verified Session</span>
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
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
