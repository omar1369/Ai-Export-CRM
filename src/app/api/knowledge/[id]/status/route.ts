import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { transitionKnowledgeStatus } from "@/lib/services/knowledge";
import { KnowledgeStatusActionSchema } from "@/lib/validation/knowledge";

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
    const parsed = KnowledgeStatusActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const item = await transitionKnowledgeStatus(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data.action
    );

    return NextResponse.json({ data: { item } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update knowledge status";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
