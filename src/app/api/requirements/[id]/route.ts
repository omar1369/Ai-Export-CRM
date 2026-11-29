import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { updateBuyerRequirement } from "@/lib/services/interactions";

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

    await updateBuyerRequirement(authContext.organization.id, id, {
      productName: body.product_name,
      specifications: body.specifications,
      packaging: body.packaging,
      quantityValue: body.quantity_value,
      quantityUnit: body.quantity_unit,
      frequency: body.frequency,
      privateLabel: body.private_label,
      targetPriceValue: body.target_price_value,
      targetPriceCurrency: body.target_price_currency,
      commercialRequest: body.commercial_request,
      missingInformation: body.missing_information,
    });

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update requirement";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
