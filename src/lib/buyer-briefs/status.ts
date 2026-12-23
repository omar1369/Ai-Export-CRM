export type BriefIssueType = "missing_brief" | "missing_products" | "open_gaps";
export type BriefCompletionStatus = "missing" | "incomplete" | "complete";

export interface BriefStatusInput {
  itemCount: number;
  missingInfo?: string[] | null;
}

export interface EvaluatedBriefStatus {
  status: BriefCompletionStatus;
  label: string;
  isComplete: boolean;
  issueType: BriefIssueType | null;
  missingInfo: string[];
}

/**
 * Single source of truth for Buyer Brief completion status.
 * Reused across Deal Header, Buyer Brief Panel, Follow-up Alerts, and Oversight Queues
 * so all surfaces agree on whether a deal's brief is Missing, Incomplete, or Complete.
 */
export function evaluateBuyerBriefStatus(
  brief: BriefStatusInput | null | undefined
): EvaluatedBriefStatus {
  if (!brief) {
    return {
      status: "missing",
      label: "Brief Missing",
      isComplete: false,
      issueType: "missing_brief",
      missingInfo: ["No structured Buyer Brief created yet"],
    };
  }

  const openGaps = Array.isArray(brief.missingInfo)
    ? brief.missingInfo.map((g) => g.trim()).filter(Boolean)
    : [];

  if (brief.itemCount <= 0) {
    return {
      status: "incomplete",
      label: "Incomplete (No Products)",
      isComplete: false,
      issueType: "missing_products",
      missingInfo: ["No SKU product lines entered", ...openGaps],
    };
  }

  if (openGaps.length > 0) {
    return {
      status: "incomplete",
      label: `Incomplete (${openGaps.length} open gap${openGaps.length === 1 ? "" : "s"})`,
      isComplete: false,
      issueType: "open_gaps",
      missingInfo: openGaps,
    };
  }

  return {
    status: "complete",
    label: "Brief Complete",
    isComplete: true,
    issueType: null,
    missingInfo: [],
  };
}
