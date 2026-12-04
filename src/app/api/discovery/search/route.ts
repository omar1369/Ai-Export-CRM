import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  AddManualDiscoveredBuyerSchema,
  SearchDiscoverySchema,
} from "@/lib/validation/discovery";
import {
  addManualDiscoveredBuyer,
  listDiscoveryOverview,
  searchAndRecordBuyers,
} from "@/lib/services/discovery";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const overview = await listDiscoveryOverview(authContext.organization.id);
    return NextResponse.json({ data: overview });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load discovery workspace";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (body && body.mode === "manual_add") {
      const parsed = AddManualDiscoveredBuyerSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid manual buyer payload" },
          { status: 400 }
        );
      }
      const id = await addManualDiscoveredBuyer({
        organizationId: authContext.organization.id,
        userId: authContext.userId,
        ...parsed.data,
      });
      const overview = await listDiscoveryOverview(authContext.organization.id);
      return NextResponse.json({ data: { createdId: id, overview } }, { status: 201 });
    }

    const parsed = SearchDiscoverySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid discovery search parameters" },
        { status: 400 }
      );
    }

    const result = await searchAndRecordBuyers({
      organizationId: authContext.organization.id,
      userId: authContext.userId,
      ...parsed.data,
    });
    const overview = await listDiscoveryOverview(authContext.organization.id);

    return NextResponse.json({
      data: {
        searchResult: result.searchResult,
        insertedCount: result.insertedCount,
        overview,
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Discovery search failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
