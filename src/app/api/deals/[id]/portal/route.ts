import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import {
  createBuyerPortalLink,
  listPortalLinksForDeal,
  revokeBuyerPortalLink,
} from "@/lib/services/portal";
import { CreateBuyerPortalLinkSchema } from "@/lib/validation/portal";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const links = await listPortalLinksForDeal(authContext.organization.id, id);
    return NextResponse.json({ data: { links } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to list portal links";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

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
    const body = await req.json();
    const parsed = CreateBuyerPortalLinkSchema.safeParse({
      ...(body || {}),
      deal_id: id,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid portal link payload" },
        { status: 400 }
      );
    }

    const result = await createBuyerPortalLink(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;
    const portalUrl = `${origin.replace(/\/$/, "")}/portal/${result.rawToken}`;

    return NextResponse.json(
      { data: { link: result.link, portalUrl } },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to create portal link";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const linkId = searchParams.get("linkId");
    if (!linkId) {
      return NextResponse.json({ error: "Missing linkId" }, { status: 400 });
    }

    await revokeBuyerPortalLink(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      linkId
    );
    return NextResponse.json({ data: { revoked: true } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to revoke portal link";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
