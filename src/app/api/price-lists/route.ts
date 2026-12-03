import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createPriceList, listPriceLists } from "@/lib/services/quotations";
import { CreatePriceListSchema } from "@/lib/validation/quotations";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const priceLists = await listPriceLists(
      authContext.organization.id,
      authContext.role,
      authContext.permissions
    );

    return NextResponse.json({ data: { priceLists } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load price lists";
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
    const parsed = CreatePriceListSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid price list data" },
        { status: 400 }
      );
    }

    const priceList = await createPriceList(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { priceList } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to create price list";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
