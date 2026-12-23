import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  getVisibleBottomNavItems,
  getVisibleMainNavItems,
  isNavItemActive,
  CRM_MAIN_NAV_ITEMS,
} from "./crm-nav";

const SRC_DIR = path.resolve(__dirname, "../..");

describe("Role-Based CRM Navigation (21 -> 10 consolidation)", () => {
  it("keeps main navigation at 10 items or fewer for every role", () => {
    for (const role of ["admin", "manager", "employee", "finance"] as const) {
      const items = getVisibleMainNavItems(role, { isTradeProviderConfigured: true });
      expect(items.length).toBeLessThanOrEqual(10);
    }
  });

  it("hides Payments, Reports, and Settings from Sales reps (employee)", () => {
    const mainIds = getVisibleMainNavItems("employee").map((i) => i.id);
    const bottomIds = getVisibleBottomNavItems("employee").map((i) => i.id);

    expect(mainIds).not.toContain("payments");
    expect(mainIds).not.toContain("reports");
    expect(bottomIds).not.toContain("settings");
    expect(bottomIds).toContain("help");
  });

  it("shows Payments only to Admin and Finance", () => {
    expect(getVisibleMainNavItems("admin").map((i) => i.id)).toContain("payments");
    expect(getVisibleMainNavItems("finance").map((i) => i.id)).toContain("payments");
    expect(getVisibleMainNavItems("manager").map((i) => i.id)).not.toContain("payments");
    expect(getVisibleMainNavItems("employee").map((i) => i.id)).not.toContain("payments");
  });

  it("hides Find Buyers until a trade data provider is configured", () => {
    expect(
      getVisibleMainNavItems("admin", { isTradeProviderConfigured: false }).map((i) => i.id)
    ).not.toContain("findBuyers");
    expect(
      getVisibleMainNavItems("admin", { isTradeProviderConfigured: true }).map((i) => i.id)
    ).toContain("findBuyers");
    expect(
      getVisibleMainNavItems("finance", { isTradeProviderConfigured: true }).map((i) => i.id)
    ).not.toContain("findBuyers");
  });

  it("points Finance Home link to /app?view=home so default /app lands on Payments", () => {
    const financeHome = getVisibleMainNavItems("finance").find((i) => i.id === "home");
    expect(financeHome?.href).toBe("/app?view=home");
  });

  it("highlights active parent items on nested detail routes", () => {
    const deals = CRM_MAIN_NAV_ITEMS.find((i) => i.id === "deals")!;
    const buyers = CRM_MAIN_NAV_ITEMS.find((i) => i.id === "buyers")!;
    const shipments = CRM_MAIN_NAV_ITEMS.find((i) => i.id === "shipments")!;

    expect(isNavItemActive("/app/deals/abc-123", deals)).toBe(true);
    expect(isNavItemActive("/app/companies/xyz", buyers)).toBe(true);
    expect(isNavItemActive("/app/contacts/xyz", buyers)).toBe(true);
    expect(isNavItemActive("/app/orders/ord-1", shipments)).toBe(true);
  });

  it("disables prefetching on all sidebar and mobile nav links", () => {
    const sidebar = fs.readFileSync(
      path.join(SRC_DIR, "components/layout/crm-sidebar.tsx"),
      "utf8"
    );
    const mobileNav = fs.readFileSync(
      path.join(SRC_DIR, "components/layout/crm-mobile-nav.tsx"),
      "utf8"
    );

    const sidebarLinks = sidebar.match(/<Link\b/g)?.length || 0;
    const sidebarPrefetchFalse = sidebar.match(/prefetch=\{false\}/g)?.length || 0;
    expect(sidebarLinks).toBeGreaterThan(0);
    expect(sidebarPrefetchFalse).toBe(sidebarLinks);

    const mobileLinks = mobileNav.match(/<Link\b/g)?.length || 0;
    const mobilePrefetchFalse = mobileNav.match(/prefetch=\{false\}/g)?.length || 0;
    expect(mobileLinks).toBeGreaterThan(0);
    expect(mobilePrefetchFalse).toBe(mobileLinks);
  });
});
