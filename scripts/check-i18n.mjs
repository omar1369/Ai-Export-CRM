import fs from "node:fs";
import path from "node:path";

const enPath = path.resolve("src/lib/i18n/en.json");
const arPath = path.resolve("src/lib/i18n/ar.json");

const en = JSON.parse(fs.readFileSync(enPath, "utf8"));
const ar = JSON.parse(fs.readFileSync(arPath, "utf8"));

function flatten(obj, prefix = "") {
  const entries = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      entries.push(...flatten(value, fullKey));
    } else {
      entries.push([fullKey, value]);
    }
  }
  return entries;
}

const enMap = new Map(flatten(en));
const arMap = new Map(flatten(ar));

const missingInAr = [];
const emptyInAr = [];

for (const [key] of enMap) {
  if (!arMap.has(key)) {
    missingInAr.push(key);
  } else {
    const val = arMap.get(key);
    if (typeof val !== "string" || val.trim().length === 0) {
      emptyInAr.push(key);
    }
  }
}

if (missingInAr.length > 0 || emptyInAr.length > 0) {
  if (missingInAr.length > 0) {
    console.error("Missing Arabic translation keys:\n  - " + missingInAr.join("\n  - "));
  }
  if (emptyInAr.length > 0) {
    console.error("Empty Arabic translation keys:\n  - " + emptyInAr.join("\n  - "));
  }
  process.exit(1);
}

console.log(`i18n check passed: ${enMap.size} EN keys matched by ${arMap.size} non-empty AR keys.`);
