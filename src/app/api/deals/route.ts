import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { listDeals, createDeal } from "@/lib/services/deals";
import { CreateDealSchema, DealStage } from "@/lib/validation/deal";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const stage = (searchParams.get("stage") as DealStage | "all") || undefined;
    const ownerUserId = searchParams.get("ownerUserId") || undefined;
    const companyId = searchParams.get("companyId") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "25", 10);

    const result = await listDeals(authContext.organization.id, {
      search,
      stage,
      ownerUserId,
      companyId,
      page,
      limit,
    });

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch deals";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = CreateDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const deal = await createDeal(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { deal } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create deal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
