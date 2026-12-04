import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { ImportDiscoveredBuyerSchema } from "@/lib/validation/discovery";
import { importDiscoveredBuyerToCrm } from "@/lib/services/discovery";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = ImportDiscoveredBuyerSchema.safeParse(body || {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid import resolution payload" },
        { status: 400 }
      );
    }

    const outcome = await importDiscoveredBuyerToCrm({
      organizationId: authContext.organization.id,
      userId: authContext.userId,
      discoveredBuyerId: id,
      resolution: parsed.data.resolution,
      targetCompanyId: parsed.data.targetCompanyId,
    });

    return NextResponse.json({ data: outcome });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to import buyer";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
