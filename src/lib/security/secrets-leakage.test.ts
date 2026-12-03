import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      arrayOfFiles = getAllFiles(fullPath, arrayOfFiles);
    } else {
      if (
        (file.endsWith(".ts") || file.endsWith(".tsx") || file.endsWith(".js") || file.endsWith(".json")) &&
        !file.includes(".test.")
      ) {
        arrayOfFiles.push(fullPath);
      }
    }
  });

  return arrayOfFiles;
}

describe("Phase 10 Security: Secrets Exposure & Client Leakage Prevention", () => {
  const srcDir = path.resolve(process.cwd(), "src");
  const productionSrcFiles = getAllFiles(srcDir);

  it("ensures no production source file exposes hardcoded live API keys or tokens", () => {
    const liveKeyPattern = /(sk-[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|eyJhbGciOi[a-zA-Z0-9_-]{20,})/;

    productionSrcFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, "utf-8");
      const match = content.match(liveKeyPattern);

      if (match) {
        throw new Error(
          `Potential hardcoded live secret key detected in ${filePath}: ${match[0].slice(0, 8)}...`
        );
      }
    });
  });

  it("ensures no NEXT_PUBLIC_ variable ever contains SERVICE_ROLE or SECRET", () => {
    productionSrcFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, "utf-8");
      const pattern = /NEXT_PUBLIC_[A-Z0-9_]*(SERVICE_ROLE|SECRET|OPENAI|GEMINI)/gi;
      const match = content.match(pattern);
      expect(match).toBeNull();
    });
  });

  it("ensures no client component ('use client') imports admin supabase client or OpenAI directly", () => {
    productionSrcFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, "utf-8");
      if (content.includes('"use client"') || content.includes("'use client'")) {
        // Must not import createAdminClient or admin.ts
        expect(
          content.includes("createAdminClient"),
          `Client component ${filePath} must not reference createAdminClient`
        ).toBe(false);

        expect(
          content.includes("@/lib/supabase/admin"),
          `Client component ${filePath} must not import admin client`
        ).toBe(false);

        // Must not import OpenAI or Gemini AI client directly in browser
        expect(
          /from\s+["'](openai|@google\/genai)["']/.test(content),
          `Client component ${filePath} must not import AI SDKs directly`
        ).toBe(false);
      }
    });
  });

  it("ensures client components use safe public environment variables only", () => {
    productionSrcFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, "utf-8");
      if (content.includes('"use client"') || content.includes("'use client'")) {
        // Check any process.env references
        const envMatches = content.match(/process\.env\.([A-Z0-9_]+)/g);
        if (envMatches) {
          envMatches.forEach((envVar) => {
            const varName = envVar.replace("process.env.", "");
            // Allow NODE_ENV and NEXT_PUBLIC_*
            const isSafe = varName === "NODE_ENV" || varName.startsWith("NEXT_PUBLIC_");
            expect(
              isSafe,
              `Client component ${filePath} references non-public env var ${varName}`
            ).toBe(true);
          });
        }
      }
    });
  });
});
