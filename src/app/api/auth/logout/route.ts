import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_ORG_COOKIE } from "@/lib/auth/authorization";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const response = NextResponse.json({
    data: {
      success: true,
      message: "Signed out successfully",
    },
  });

  // Clear active org cookie
  response.cookies.delete(ACTIVE_ORG_COOKIE);

  return response;
}
