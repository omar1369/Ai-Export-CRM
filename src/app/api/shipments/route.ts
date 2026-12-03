import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createShipment, listShipments } from "@/lib/services/shipments";
import { CreateShipmentSchema } from "@/lib/validation/orders";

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
    const orderId = searchParams.get("orderId") || undefined;
    const dealId = searchParams.get("dealId") || undefined;
    const status = searchParams.get("status") || undefined;

    const shipments = await listShipments(authContext.organization.id, {
      orderId,
      dealId,
      status,
    });

    return NextResponse.json({ data: { shipments } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch shipments";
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
    const parsed = CreateShipmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid shipment payload" },
        { status: 400 }
      );
    }

    const shipment = await createShipment(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { shipment } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to create shipment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
