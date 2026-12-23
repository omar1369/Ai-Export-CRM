import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import nextConfig from "../../../next.config";

const SRC_DIR = path.resolve(__dirname, "../..");

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe("Phase 1 Security, SEO & Branding Hygiene", () => {
  it("configures required security headers in next.config.ts", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const headerRules = await nextConfig.headers!();
    expect(headerRules.length).toBeGreaterThan(0);

    const headerKeys = headerRules[0].headers.map((h) => h.key.toLowerCase());
    expect(headerKeys).toContain("content-security-policy");
    expect(headerKeys).toContain("x-frame-options");
    expect(headerKeys).toContain("x-content-type-options");
    expect(headerKeys).toContain("referrer-policy");
    expect(headerKeys).toContain("permissions-policy");
  });

  it("removes all legacy 'AI Export CRM' mentions from src/", () => {
    const files = collectFiles(SRC_DIR, [".ts", ".tsx", ".json"]);
    const offenders: string[] = [];
    for (const file of files) {
      if (file.endsWith("phase1-hygiene.test.ts")) continue;
      const content = fs.readFileSync(file, "utf8");
      if (content.includes("AI Export CRM")) {
        offenders.push(path.relative(SRC_DIR, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("does not expose raw missingEnvVars names in client UI components", () => {
    const componentsDir = path.join(SRC_DIR, "components");
    const files = collectFiles(componentsDir, [".ts", ".tsx"]);
    const offenders: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      if (content.includes("missingEnvVars")) {
        offenders.push(path.relative(SRC_DIR, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("does not use invalid Tailwind v3 inset-inline-* utilities in components", () => {
    const componentsDir = path.join(SRC_DIR, "components");
    const files = collectFiles(componentsDir, [".ts", ".tsx"]);
    const offenders: string[] = [];
    const invalidUtilityPattern = /\binset-inline-(?:start|end)-\S+/;
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      if (invalidUtilityPattern.test(content)) {
        offenders.push(path.relative(SRC_DIR, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("exports robots.txt disallowing private app/api/portal routes", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    const disallowed = Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow];
    expect(disallowed).toContain("/app/");
    expect(disallowed).toContain("/api/");
    expect(disallowed).toContain("/portal/");
    expect(r.sitemap).toContain("/sitemap.xml");
  });

  it("exports sitemap.xml with public marketing routes only", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/features"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/pricing"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/contact"))).toBe(true);
    expect(urls.some((u) => u.includes("/app"))).toBe(false);
    expect(urls.some((u) => u.includes("/portal"))).toBe(false);
  });

  it("returns 404 via notFound() for invalid buyer portal tokens", () => {
    const portalPage = fs.readFileSync(
      path.join(SRC_DIR, "app/portal/[token]/page.tsx"),
      "utf8"
    );
    expect(portalPage).toContain("notFound()");
  });
});
