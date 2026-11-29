import { describe, it, expect } from "vitest";
import { slugify } from "./organization";

describe("Organization Slugification", () => {
  it("converts company names to clean URL slugs", () => {
    expect(slugify("Nile Valley Agri Exports")).toBe("nile-valley-agri-exports");
    expect(slugify("Al-Mansour Trading & Co.")).toBe("al-mansour-trading-co");
    expect(slugify("  Mediterranean Foods Ltd.  ")).toBe("mediterranean-foods-ltd");
  });

  it("handles empty or special character only names safely", () => {
    const slug = slugify("$$$");
    expect(slug).toMatch(/^org-[a-z0-9]+$/);
  });
});
