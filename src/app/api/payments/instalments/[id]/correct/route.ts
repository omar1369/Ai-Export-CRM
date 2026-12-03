import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { correctPaymentInstalment } from "@/lib/services/payments";
import { CorrectPaymentInstalmentSchema } from "@/lib/validation/payments";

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
    const parsed = CorrectPaymentInstalmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid correction payload" },
        { status: 400 }
      );
    }

    const instalment = await correctPaymentInstalment(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      authContext.permissions,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { instalment } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to log payment correction";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
