import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("cn utility", () => {
  it("merges class names cleanly", () => {
    expect(cn("px-2 py-1", "bg-primary")).toBe("px-2 py-1 bg-primary");
  });

  it("handles conditional classes correctly", () => {
    expect(cn("base-class", true && "is-active", false && "is-hidden")).toBe(
      "base-class is-active"
    );
  });

  it("resolves conflicting Tailwind utility classes cleanly", () => {
    // tailwind-merge should resolve conflicting padding
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("handles undefined, null, and empty values gracefully", () => {
    expect(cn("btn", undefined, null, false, "")).toBe("btn");
  });
});
