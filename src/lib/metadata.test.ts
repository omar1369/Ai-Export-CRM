import { describe, it, expect } from "vitest";
import { constructMetadata } from "./metadata";

describe("constructMetadata", () => {
  it("generates default metadata when no options are provided", () => {
    const meta = constructMetadata();
    expect(meta.title).toBe("AI Export CRM | Dedicated Relationship Desk for Export Teams");
    expect(meta.description).toContain("export trade teams");
    expect(meta.metadataBase).toBeDefined();
    expect((meta.openGraph as Record<string, unknown>)?.type).toBe("website");
  });

  it("appends title suffix when custom title is provided", () => {
    const meta = constructMetadata({ title: "Custom Title" });
    expect(meta.title).toBe("Custom Title | AI Export CRM");
  });

  it("sets correct canonical url from path", () => {
    const meta = constructMetadata({ path: "/features" });
    expect(meta.alternates?.canonical).toBe("/features");
  });

  it("sets noIndex robots directive when noIndex is true", () => {
    const meta = constructMetadata({ noIndex: true });
    expect(meta.robots).toEqual({ index: false, follow: false });
  });
});
