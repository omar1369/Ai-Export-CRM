import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getExportReports, ReportRangeKey } from "@/lib/services/reports";
import { getPilotScorecard, listTradeEventRoi } from "@/lib/services/pilot-events";
import { ReportsView } from "@/components/reports/reports-view";

export const metadata = {
  title: "Reports",
  description: "Win rate, quote-to-order conversion, pipeline by country and product.",
};

const VALID_RANGES: ReportRangeKey[] = ["30d", "90d", "12m", "all"];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  // Sales reps and logistics officers do not access org-wide owner reports
  if (authContext.role === "employee" || authContext.role === "logistics") {
    redirect("/app");
  }

  const params = await searchParams;
  const rawRange = (params.range || "90d") as ReportRangeKey;
  const range: ReportRangeKey = VALID_RANGES.includes(rawRange) ? rawRange : "90d";

  const orgId = authContext.organization.id;
  const [reports, pilotScorecard, tradeEvents] = await Promise.all([
    getExportReports(orgId, range),
    getPilotScorecard(orgId).catch(() => []),
    listTradeEventRoi(orgId).catch(() => []),
  ]);

  return (
    <ReportsView
      reports={reports}
      pilotScorecard={pilotScorecard}
      tradeEvents={tradeEvents}
      canManagePilot={authContext.role === "admin" || authContext.role === "manager"}
    />
  );
}
