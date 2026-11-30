import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { DEAL_STAGES, STAGE_LABELS } from "@/lib/validation/deal";

describe("Phase 10 UX & Accessibility Hardening", () => {
  it("enforces the seven approved deal stages in exact canonical order", () => {
    const expectedStages = [
      "new_contact",
      "qualified",
      "quotation_requested",
      "quotation_sent",
      "negotiation",
      "won",
      "lost",
    ];

    expect(DEAL_STAGES).toEqual(expectedStages);
    expect(Object.keys(STAGE_LABELS)).toEqual(expectedStages);
  });

  it("ensures reduced-motion media query is configured in global CSS", () => {
    const cssPath = path.resolve(process.cwd(), "src/styles/globals.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");

    expect(cssContent).toContain("@media (prefers-reduced-motion: reduce)");
    expect(cssContent).toContain("animation-duration: 0.01ms !important");
    expect(cssContent).toContain("transition-duration: 0.01ms !important");
  });

  it("ensures accessible skip-to-content links exist in workspace and marketing layouts", () => {
    const appLayoutPath = path.resolve(process.cwd(), "src/app/app/layout.tsx");
    const appLayout = fs.readFileSync(appLayoutPath, "utf-8");

    expect(appLayout).toContain('href="#main-content"');
    expect(appLayout).toContain("Skip to main content");
    expect(appLayout).toContain('id="main-content"');

    const marketingLayoutPath = path.resolve(process.cwd(), "src/app/(marketing)/layout.tsx");
    const marketingLayout = fs.readFileSync(marketingLayoutPath, "utf-8");

    expect(marketingLayout).toContain('href="#main-content"');
    expect(marketingLayout).toContain("Skip to main content");
    expect(marketingLayout).toContain('id="main-content"');
  });

  it("verifies design tokens define semantic colors across light, dark, and candidate palettes", () => {
    const cssPath = path.resolve(process.cwd(), "src/styles/globals.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");

    // Semantic tokens
    const requiredTokens = [
      "--canvas",
      "--surface",
      "--text-primary",
      "--text-secondary",
      "--primary",
      "--border",
      "--success",
      "--warning",
      "--danger",
    ];

    requiredTokens.forEach((token) => {
      expect(cssContent).toContain(token);
    });

    // Check candidate palettes exist
    expect(cssContent).toContain('[data-palette="royal-amethyst"]');
    expect(cssContent).toContain('[data-palette="burgundy-champagne"]');
    expect(cssContent).toContain('[data-palette="graphite-lime"]');
  });

  it("ensures FormField links input error description to aria-describedby", () => {
    const formFieldPath = path.resolve(process.cwd(), "src/components/ui/form-field.tsx");
    const formField = fs.readFileSync(formFieldPath, "utf-8");

    expect(formField).toContain("aria-invalid");
    expect(formField).toContain("aria-describedby");
    expect(formField).toContain("role=\"alert\"");
  });

  it("ensures workspace loading and error boundaries exist", () => {
    const loadingPath = path.resolve(process.cwd(), "src/app/app/loading.tsx");
    const errorPath = path.resolve(process.cwd(), "src/app/app/error.tsx");
    const notFoundPath = path.resolve(process.cwd(), "src/app/not-found.tsx");

    expect(fs.existsSync(loadingPath)).toBe(true);
    expect(fs.existsSync(errorPath)).toBe(true);
    expect(fs.existsSync(notFoundPath)).toBe(true);

    const loadingContent = fs.readFileSync(loadingPath, "utf-8");
    expect(loadingContent).toContain('aria-busy="true"');
    expect(loadingContent).toContain('aria-label="Loading workspace"');

    const errorContent = fs.readFileSync(errorPath, "utf-8");
    expect(errorContent).toContain("WorkspaceError");
    expect(errorContent).toContain("reset");
  });
});
