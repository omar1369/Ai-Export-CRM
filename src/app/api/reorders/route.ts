import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { getReorderOpportunities } from "@/lib/services/reorders";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const reorders = await getReorderOpportunities(authContext.organization.id);
    return NextResponse.json({ data: { reorders } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load reorder prompts";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
