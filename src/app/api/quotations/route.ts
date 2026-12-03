import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createQuotation, listQuotations } from "@/lib/services/quotations";
import { CreateQuotationSchema } from "@/lib/validation/quotations";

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
    const status = searchParams.get("status") || undefined;
    const dealId = searchParams.get("dealId") || undefined;
    const search = searchParams.get("search") || undefined;

    const quotations = await listQuotations(authContext.organization.id, {
      status,
      dealId,
      search,
    });

    return NextResponse.json({ data: { quotations } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch quotations";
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
    const parsed = CreateQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid quotation input" },
        { status: 400 }
      );
    }

    const quotation = await createQuotation(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      authContext.permissions,
      parsed.data
    );

    return NextResponse.json({ data: { quotation } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to create quotation";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
