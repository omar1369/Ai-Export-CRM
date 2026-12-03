import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getQuotationById, saveQuotationEdits } from "@/lib/services/quotations";
import { SaveQuotationSchema } from "@/lib/validation/quotations";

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
    const quotation = await getQuotationById(authContext.organization.id, id, {
      callerRole: authContext.role,
      callerPermissions: authContext.permissions,
    });

    return NextResponse.json({ data: { quotation } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Quotation not found";
    return NextResponse.json({ error: message }, { status: 404 });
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
    const parsed = SaveQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid quotation changes" },
        { status: 400 }
      );
    }

    const quotation = await saveQuotationEdits(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      authContext.permissions,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { quotation } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to save quotation";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
