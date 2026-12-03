import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getBuyerBriefByDealId, upsertBuyerBriefForDeal } from "@/lib/services/buyer-briefs";
import { UpsertBuyerBriefSchema } from "@/lib/validation/buyer-briefs";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const brief = await getBuyerBriefByDealId(authContext.organization.id, id);
    return NextResponse.json({ data: { brief } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load buyer brief";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = UpsertBuyerBriefSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const brief = await upsertBuyerBriefForDeal(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { brief } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to save buyer brief";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
