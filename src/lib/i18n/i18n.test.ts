import { describe, it, expect } from "vitest";
import enJson from "./en.json";
import arJson from "./ar.json";
import {
  formatLocalizedCurrency,
  formatLocalizedDate,
  formatLocalizedNumber,
  getDictionary,
  getTextDirection,
  normalizeLocale,
} from "./index";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object") {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

describe("Track B2-1: Bilingual EN/AR i18n & RTL Architecture", () => {
  it("maintains strict 100% key parity and non-empty translations between en.json and ar.json", () => {
    const enKeys = flattenKeys(enJson);
    const arKeys = flattenKeys(arJson);

    expect(enKeys.length).toBeGreaterThan(30);
    expect(arKeys).toEqual(enKeys);

    for (const key of arKeys) {
      const enVal = getValueByPath(enJson, key);
      const arVal = getValueByPath(arJson, key);
      expect(typeof enVal).toBe("string");
      expect(typeof arVal).toBe("string");
      expect(String(arVal).trim().length).toBeGreaterThan(0);
    }
  });

  it("maps locales cleanly to RTL/LTR directions and bilingual dictionaries", () => {
    expect(normalizeLocale("ar")).toBe("ar");
    expect(normalizeLocale("fr")).toBe("en");
    expect(normalizeLocale(null)).toBe("en");

    expect(getTextDirection("en")).toBe("ltr");
    expect(getTextDirection("ar")).toBe("rtl");

    expect(getDictionary("ar").nav.dashboard).toBe("لوحة التحكم");
    expect(getDictionary("en").nav.dashboard).toBe("Dashboard");
  });

  it("formats localized numbers, currencies, and dates without crashing", () => {
    expect(formatLocalizedNumber(1250, "en")).toBe("1,250");
    expect(formatLocalizedNumber(1250, "ar")).toContain("1");

    const usdEn = formatLocalizedCurrency(2500, "USD", "en");
    const usdAr = formatLocalizedCurrency(2500, "USD", "ar");
    expect(usdEn).toContain("2,500");
    expect(usdAr).toContain("2,500");

    const dEn = formatLocalizedDate("2026-12-04T10:00:00Z", "en", "UTC");
    const dAr = formatLocalizedDate("2026-12-04T10:00:00Z", "ar", "UTC");
    expect(dEn).toContain("2026");
    expect(dAr).toContain("2026");
  });
});
