import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { listKnowledgeItems, createKnowledgeItem } from "@/lib/services/knowledge";
import { CreateKnowledgeItemSchema } from "@/lib/validation/knowledge";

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
    const items = await listKnowledgeItems(authContext.organization.id, {
      category: searchParams.get("category") || undefined,
      visibility: searchParams.get("visibility") || undefined,
      approvalStatus: searchParams.get("approvalStatus") || undefined,
      search: searchParams.get("search") || undefined,
    });

    return NextResponse.json({ data: { items } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch knowledge items";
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
    const parsed = CreateKnowledgeItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const item = await createKnowledgeItem(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { item } }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to create knowledge item";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
