import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { DuplicateCheckQuerySchema } from "@/lib/validation/capture";
import { checkDuplicateContacts } from "@/lib/services/capture";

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
    const query = DuplicateCheckQuerySchema.parse({
      email: searchParams.get("email") || undefined,
      phone: searchParams.get("phone") || undefined,
      fullName: searchParams.get("fullName") || undefined,
      companyName: searchParams.get("companyName") || undefined,
    });

    const matches = await checkDuplicateContacts(
      authContext.organization.id,
      query
    );

    return NextResponse.json({
      data: {
        matches,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to check duplicates";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
