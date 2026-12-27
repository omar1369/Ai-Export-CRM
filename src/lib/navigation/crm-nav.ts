import type { Role } from "@/lib/auth/permissions";
import type { Dictionary } from "@/lib/i18n";

export type NavIconKey =
  | "home"
  | "today"
  | "deals"
  | "buyers"
  | "quotes"
  | "shipments"
  | "payments"
  | "products"
  | "reports"
  | "findBuyers"
  | "settings"
  | "help";

export interface CrmNavItem {
  id: NavIconKey;
  navKey: keyof Dictionary["nav"];
  href: string;
  roles: Role[];
  requiresTradeProvider?: boolean;
  activePrefixes: string[];
}

/**
 * Single source of truth for Dex AI's deal-centric CRM navigation (10 main items max).
 * Bottom-pinned items (Settings, Help) sit separately in the sidebar footer.
 */
export const CRM_MAIN_NAV_ITEMS: CrmNavItem[] = [
  {
    id: "home",
    navKey: "home",
    href: "/app",
    roles: ["admin", "manager", "employee", "finance", "logistics"],
    activePrefixes: ["/app/dashboard"],
  },
  {
    id: "today",
    navKey: "today",
    href: "/app/today",
    roles: ["admin", "manager", "employee"],
    activePrefixes: ["/app/today", "/app/follow-ups", "/app/tasks", "/app/email-drafts"],
  },
  {
    id: "deals",
    navKey: "deals",
    href: "/app/pipeline",
    roles: ["admin", "manager", "employee"],
    activePrefixes: ["/app/pipeline", "/app/deals", "/app/samples", "/app/artworks"],
  },
  {
    id: "buyers",
    navKey: "buyers",
    href: "/app/buyers",
    roles: ["admin", "manager", "employee", "finance", "logistics"],
    activePrefixes: ["/app/buyers", "/app/companies", "/app/contacts", "/app/imports", "/app/interactions"],
  },
  {
    id: "quotes",
    navKey: "quotes",
    href: "/app/quotations",
    roles: ["admin", "manager", "employee", "finance"],
    activePrefixes: ["/app/quotations"],
  },
  {
    id: "shipments",
    navKey: "shipments",
    href: "/app/shipments",
    roles: ["admin", "manager", "employee", "finance", "logistics"],
    activePrefixes: ["/app/shipments", "/app/orders"],
  },
  {
    id: "payments",
    navKey: "payments",
    href: "/app/payments",
    roles: ["admin", "finance"],
    activePrefixes: ["/app/payments"],
  },
  {
    id: "products",
    navKey: "products",
    href: "/app/products",
    roles: ["admin", "manager", "employee"],
    activePrefixes: ["/app/products", "/app/knowledge"],
  },
  {
    id: "reports",
    navKey: "reports",
    href: "/app/reports",
    roles: ["admin", "manager", "finance"],
    activePrefixes: ["/app/reports"],
  },
  {
    id: "findBuyers",
    navKey: "findBuyers",
    href: "/app/discovery",
    roles: ["admin", "manager", "employee"],
    requiresTradeProvider: true,
    activePrefixes: ["/app/discovery", "/app/outreach"],
  },
];

export const CRM_BOTTOM_NAV_ITEMS: CrmNavItem[] = [
  {
    id: "settings",
    navKey: "settings",
    href: "/app/settings",
    roles: ["admin"],
    activePrefixes: ["/app/settings", "/app/team"],
  },
  {
    id: "help",
    navKey: "help",
    href: "/app/help",
    roles: ["admin", "manager", "employee", "finance", "logistics"],
    activePrefixes: ["/app/help"],
  },
];

export function getVisibleMainNavItems(
  role: Role,
  options: { isTradeProviderConfigured?: boolean } = {}
): CrmNavItem[] {
  return CRM_MAIN_NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(role)) return false;
    if (item.requiresTradeProvider && !options.isTradeProviderConfigured) return false;
    return true;
  }).map((item) =>
    item.id === "home" && role === "finance"
      ? { ...item, href: "/app?view=home" }
      : item
  );
}

export function getVisibleBottomNavItems(role: Role): CrmNavItem[] {
  return CRM_BOTTOM_NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function isNavItemActive(pathname: string, item: CrmNavItem): boolean {
  if (item.id === "home") {
    return pathname === "/app" || pathname === "/app/dashboard";
  }
  const baseHref = item.href.split("?")[0];
  if (pathname === baseHref || pathname.startsWith(`${baseHref}/`)) {
    return true;
  }
  return item.activePrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
