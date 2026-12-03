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
  LogOut,
  BookOpen,
  FileSpreadsheet,
  PackageCheck,
  FileText,
  Layers,
  Package,
  Ship,
  Landmark,
} from "lucide-react";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Role, getRoleDisplayLabel } from "@/lib/auth/permissions";

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  adminOnly?: boolean;
}

const mainNavItems: NavItem[] = [
  { title: "Dashboard", href: "/app", icon: LayoutDashboard },
  { title: "Quick Capture", href: "/app/capture/new", icon: Camera, badge: "60s" },
  { title: "Contacts", href: "/app/contacts", icon: Users },
  { title: "CSV Import", href: "/app/imports", icon: FileSpreadsheet },
  { title: "Companies", href: "/app/companies", icon: Building2 },
  { title: "Interactions", href: "/app/interactions", icon: CalendarCheck2 },
  { title: "Follow-ups", href: "/app/follow-ups", icon: CheckSquare },
  { title: "Tasks", href: "/app/tasks", icon: CheckSquare },
  { title: "Email Drafts", href: "/app/email-drafts", icon: Mail },
  { title: "Knowledge", href: "/app/knowledge", icon: BookOpen },
  { title: "Samples", href: "/app/samples", icon: PackageCheck },
  { title: "Quotations", href: "/app/quotations", icon: FileText },
  { title: "Artworks", href: "/app/artworks", icon: Layers },
  { title: "Orders", href: "/app/orders", icon: Package },
  { title: "Shipments", href: "/app/shipments", icon: Ship },
  { title: "Payments", href: "/app/payments", icon: Landmark },
  { title: "Pipeline", href: "/app/pipeline", icon: Kanban },
];

const adminNavItems: NavItem[] = [
  { title: "Team & Seats", href: "/app/team", icon: UsersRound, adminOnly: true },
  { title: "Settings", href: "/app/settings", icon: Settings },
];

interface CrmSidebarProps {
  role?: Role;
  userFullName?: string;
  organizationName?: string;
}

export function CrmSidebar({
  role = "employee",
  userFullName = "Workspace User",
  organizationName = "Export Workspace",
}: CrmSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  const initials = userFullName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase() || "U";

  const roleLabel = getRoleDisplayLabel(role);

  const filteredAdminItems = adminNavItems.filter((item) => {
    if (item.adminOnly) {
      return role === "admin";
    }
    return true;
  });

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col border-e border-border bg-surface transition-all duration-medium z-30 select-none",
        collapsed ? "w-18" : "w-64"
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-border">
        {!collapsed && (
          <Link href="/app" className="flex flex-col gap-0.5 overflow-hidden">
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
            const isCapture = item.href === "/app/capture/new";

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 rounded-control text-xs font-medium transition-colors duration-fast",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : isCapture
                    ? "text-primary font-semibold hover:bg-primary/10"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-primary",
                  collapsed && "justify-center px-0"
                )}
                title={collapsed ? item.title : undefined}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive
                      ? "text-primary-foreground"
                      : isCapture
                      ? "text-primary"
                      : "text-text-secondary"
                  )}
                />
                {!collapsed && (
                  <span className="flex-1 text-start truncate">{item.title}</span>
                )}
                {!collapsed && item.badge && (
                  <Badge
                    variant={isActive ? "secondary" : "info"}
                    className="text-[10px] py-0 px-1.5 h-4"
                  >
                    {item.badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </div>

        {/* Administration Section (Managers / Admins only) */}
        {filteredAdminItems.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-border">
            {!collapsed && (
              <span className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-text-muted text-start block mb-1">
                Workspace Governance
              </span>
            )}
            {filteredAdminItems.map((item) => {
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
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-primary-foreground" : "text-text-secondary"
                    )}
                  />
                  {!collapsed && (
                    <span className="flex-1 text-start truncate">{item.title}</span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>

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
