import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getExportReports, ReportRangeKey } from "@/lib/services/reports";
import { buildCsvReport } from "@/lib/utils/csv";

const VALID_RANGES: ReportRangeKey[] = ["30d", "90d", "12m", "all"];

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (authContext.role === "employee" || authContext.role === "logistics") {
      return NextResponse.json(
        { error: "Forbidden. Only Managers, Finance, or Administrators can export reports." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const rawRange = (searchParams.get("range") || "90d") as ReportRangeKey;
    const range: ReportRangeKey = VALID_RANGES.includes(rawRange) ? rawRange : "90d";

    const reports = await getExportReports(authContext.organization.id, range);

    const headers = ["Section", "Dimension", "Count", "Currency", "Amount"];
    const rows: Array<Array<string | number>> = [
      ["Summary", "Total Deals", reports.totalDeals, "", ""],
      ["Summary", "Won Deals", reports.wonDeals, "", ""],
      ["Summary", "Lost Deals", reports.lostDeals, "", ""],
      ["Summary", "Win Rate (%)", reports.winRatePct ?? "", "", ""],
      ["Summary", "Quotes Sent/Approved/Accepted", reports.totalQuotesSentOrAccepted, "", ""],
      ["Summary", "Converted Orders", reports.convertedOrdersCount, "", ""],
      ["Summary", "Quote-to-Order Rate (%)", reports.quoteToOrderRatePct ?? "", "", ""],
      ["Summary", "Avg Days to Order", reports.avgDaysToOrder ?? "", "", ""],
    ];

    for (const b of reports.activePipelineByCurrency) {
      rows.push(["Active Pipeline", "Total", b.count, b.currencyCode, b.amount]);
    }
    for (const c of reports.pipelineByCountry) {
      if (c.totalsByCurrency.length === 0) {
        rows.push(["Pipeline by Country", c.countryCode, c.dealCount, "", ""]);
      } else {
        for (const b of c.totalsByCurrency) {
          rows.push(["Pipeline by Country", c.countryCode, c.dealCount, b.currencyCode, b.amount]);
        }
      }
    }
    for (const p of reports.quotesByProduct) {
      if (p.totalsByCurrency.length === 0) {
        rows.push(["Quotes by Product", p.productName, p.quoteCount, "", ""]);
      } else {
        for (const b of p.totalsByCurrency) {
          rows.push(["Quotes by Product", p.productName, p.quoteCount, b.currencyCode, b.amount]);
        }
      }
    }

    const csv = buildCsvReport(headers, rows);
    const filename = `dex-ai-reports-${range}-${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to export report CSV";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
