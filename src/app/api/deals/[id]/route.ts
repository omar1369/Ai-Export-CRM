import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getDealById, updateDeal, deleteDeal } from "@/lib/services/deals";
import { UpdateDealSchema } from "@/lib/validation/deal";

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
    const deal = await getDealById(authContext.organization.id, id);
    return NextResponse.json({ data: { deal } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Deal not found";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}

export async function PATCH(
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
    const parsed = UpdateDealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const deal = await updateDeal(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { deal } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update deal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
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
    await deleteDeal(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id
    );

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to delete deal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
