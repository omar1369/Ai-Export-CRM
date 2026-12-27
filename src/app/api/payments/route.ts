import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError, canConfirmPayments } from "@/lib/auth/authorization";
import {
  createOrderPaymentSchedule,
  listPaymentLedger,
} from "@/lib/services/payments";
import { CreatePaymentScheduleSchema } from "@/lib/validation/payments";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    if (!canConfirmPayments(authContext.role, authContext.permissions)) {
      return NextResponse.json(
        { error: "Forbidden. Only Finance or authorized Administrators can access the payment ledger." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const orderId = searchParams.get("orderId") || undefined;
    const status = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;

    const ledger = await listPaymentLedger(authContext.organization.id, {
      orderId,
      status,
      search,
    });

    return NextResponse.json({ data: ledger });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load payment ledger";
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
    const parsed = CreatePaymentScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment schedule payload" },
        { status: 400 }
      );
    }

    const ledger = await createOrderPaymentSchedule(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      authContext.permissions,
      parsed.data
    );

    return NextResponse.json({ data: ledger }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to create payment schedule";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
