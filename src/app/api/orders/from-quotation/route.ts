import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createOrderFromQuotation } from "@/lib/services/orders";
import { CreateOrderFromQuotationSchema } from "@/lib/validation/orders";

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
    const parsed = CreateOrderFromQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid conversion input" },
        { status: 400 }
      );
    }

    const order = await createOrderFromQuotation(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      authContext.permissions,
      parsed.data
    );

    return NextResponse.json({ data: { order } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to convert quotation into order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
