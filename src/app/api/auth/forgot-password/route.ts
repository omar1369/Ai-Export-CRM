import { NextRequest, NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { createClient } from "@/lib/supabase/server";
import { ZodError } from "zod";

export async function POST(req: NextRequest) {
  const traceId = `pwd_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    const body = await req.json();
    const validated = forgotPasswordSchema.parse(body);

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const supabase = await createClient();

    // Sends recovery email with link to auth callback
    await supabase.auth.resetPasswordForEmail(validated.email, {
      redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
    });

    // Always return generic success to prevent email enumeration
    return NextResponse.json({
      data: {
        success: true,
        message:
          "If an account exists with this email, a password recovery link has been dispatched.",
      },
      meta: { trace_id: traceId },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Please enter a valid work email address.",
            trace_id: traceId,
            details: error.issues.map((i) => ({
              field: i.path.join("."),
              issue: i.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    console.error(`[Forgot Password API] Error ${traceId}:`, error);
    return NextResponse.json({
      data: {
        success: true,
        message:
          "If an account exists with this email, a password recovery link has been dispatched.",
      },
      meta: { trace_id: traceId },
    });
  }
}
