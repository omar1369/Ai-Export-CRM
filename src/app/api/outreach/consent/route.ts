import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { UpsertConsentSchema } from "@/lib/validation/outreach";
import { listContactConsents, upsertConsentRecord } from "@/lib/services/outreach";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const consents = await listContactConsents(authContext.organization.id);
    return NextResponse.json({ data: { consents } });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load consent records";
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
    const parsed = UpsertConsentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid consent payload" },
        { status: 400 }
      );
    }

    const res = await upsertConsentRecord({
      organizationId: authContext.organization.id,
      actorId: authContext.userId,
      actorRole: authContext.role,
      ...parsed.data,
    });

    return NextResponse.json({ data: res });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to update consent record";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
