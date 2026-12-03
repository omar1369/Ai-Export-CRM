import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { addPriceListItem } from "@/lib/services/quotations";
import { CreatePriceListItemSchema } from "@/lib/validation/quotations";

export async function POST(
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
    const parsed = CreatePriceListItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid price list item" },
        { status: 400 }
      );
    }

    const item = await addPriceListItem(
      authContext.organization.id,
      authContext.role,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { item } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to add price list item";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
