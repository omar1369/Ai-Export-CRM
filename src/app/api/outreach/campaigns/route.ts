import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { CreateCampaignSchema } from "@/lib/validation/outreach";
import {
  createOutreachCampaign,
  listOutreachCampaigns,
} from "@/lib/services/outreach";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const campaigns = await listOutreachCampaigns(authContext.organization.id);
    return NextResponse.json({ data: { campaigns } });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to list outreach campaigns";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = CreateCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid campaign payload" },
        { status: 400 }
      );
    }

    const campaign = await createOutreachCampaign({
      organizationId: authContext.organization.id,
      ownerId: authContext.userId,
      ...parsed.data,
    });

    return NextResponse.json({ data: { campaign } }, { status: 201 });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create outreach campaign";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
