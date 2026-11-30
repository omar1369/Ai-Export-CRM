import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { listTeamMembers } from "@/lib/services/team";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const members = await listTeamMembers(authContext.organization.id);
    return NextResponse.json({ data: { members } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch team members";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
