import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getInitialTheme,
  getInitialPalette,
  applyTheme,
  applyPalette,
} from "./theme";

describe("Theme and Palette utilities", () => {
  beforeEach(() => {
    // Reset document state and localStorage mock
    const store: Record<string, string> = {};
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store[key] || null,
      setItem: (key: string, value: string) => {
        store[key] = value;
      },
      removeItem: (key: string) => {
        delete store[key];
      },
      clear: () => {
        for (const k in store) delete store[k];
      },
    });

    // Mock document.documentElement
    const classList = new Set<string>();
    const attributes: Record<string, string> = {};

    vi.stubGlobal("document", {
      documentElement: {
        classList: {
          add: (cls: string) => classList.add(cls),
          remove: (cls: string) => classList.delete(cls),
          contains: (cls: string) => classList.has(cls),
        },
        setAttribute: (attr: string, val: string) => {
          attributes[attr] = val;
        },
        removeAttribute: (attr: string) => {
          delete attributes[attr];
        },
        getAttribute: (attr: string) => attributes[attr] || null,
      },
    });

    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: false }),
    });
  });

  it("returns default theme as light when no stored preference exists", () => {
    expect(getInitialTheme()).toBe("light");
  });

  it("returns default palette as neutral when no stored preference exists", () => {
    expect(getInitialPalette()).toBe("neutral");
  });

  it("reads stored palette preference from localStorage", () => {
    localStorage.setItem("ai_export_crm_palette", "royal-amethyst");
    expect(getInitialPalette()).toBe("royal-amethyst");
  });

  it("reads stored theme preference from localStorage", () => {
    localStorage.setItem("ai_export_crm_theme", "dark");
    expect(getInitialTheme()).toBe("dark");
  });

  it("applies dark theme by adding dark class to documentElement", () => {
    applyTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("ai_export_crm_theme")).toBe("dark");
  });

  it("applies light theme by removing dark class from documentElement", () => {
    applyTheme("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    applyTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("ai_export_crm_theme")).toBe("light");
  });

  it("applies candidate palette by setting data-palette attribute", () => {
    applyPalette("royal-amethyst");
    expect(document.documentElement.getAttribute("data-palette")).toBe(
      "royal-amethyst"
    );
    expect(localStorage.getItem("ai_export_crm_palette")).toBe(
      "royal-amethyst"
    );
  });

  it("removes data-palette attribute when resetting to neutral palette", () => {
    applyPalette("burgundy-champagne");
    expect(document.documentElement.getAttribute("data-palette")).toBe(
      "burgundy-champagne"
    );
    applyPalette("neutral");
    expect(document.documentElement.getAttribute("data-palette")).toBeNull();
  });
});
