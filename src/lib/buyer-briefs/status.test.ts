import { describe, it, expect } from "vitest";
import { evaluateBuyerBriefStatus } from "./status";

describe("evaluateBuyerBriefStatus (single source of truth)", () => {
  it("flags missing brief when null or undefined", () => {
    const res = evaluateBuyerBriefStatus(null);
    expect(res.status).toBe("missing");
    expect(res.isComplete).toBe(false);
    expect(res.issueType).toBe("missing_brief");
    expect(res.label).toBe("Brief Missing");
  });

  it("flags incomplete when no product lines exist", () => {
    const res = evaluateBuyerBriefStatus({ itemCount: 0, missingInfo: ["Port TBC"] });
    expect(res.status).toBe("incomplete");
    expect(res.isComplete).toBe(false);
    expect(res.issueType).toBe("missing_products");
    expect(res.missingInfo).toContain("No SKU product lines entered");
    expect(res.missingInfo).toContain("Port TBC");
  });

  it("flags incomplete when product lines exist but open gaps remain", () => {
    const res = evaluateBuyerBriefStatus({
      itemCount: 2,
      missingInfo: ["Packaging size", "  ", "Incoterm"],
    });
    expect(res.status).toBe("incomplete");
    expect(res.issueType).toBe("open_gaps");
    expect(res.label).toBe("Incomplete (2 open gaps)");
    expect(res.missingInfo).toEqual(["Packaging size", "Incoterm"]);
  });

  it("returns complete when products exist and no open gaps remain", () => {
    const res = evaluateBuyerBriefStatus({ itemCount: 1, missingInfo: [] });
    expect(res.status).toBe("complete");
    expect(res.isComplete).toBe(true);
    expect(res.issueType).toBeNull();
    expect(res.label).toBe("Brief Complete");
  });
});
