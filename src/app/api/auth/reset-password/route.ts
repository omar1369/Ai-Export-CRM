import { NextRequest, NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { createClient } from "@/lib/supabase/server";
import { ZodError } from "zod";

export async function POST(req: NextRequest) {
  const traceId = `rst_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    const body = await req.json();
    const validated = resetPasswordSchema.parse(body);

    const supabase = await createClient();
    const { error } = await supabase.auth.updateUser({
      password: validated.password,
    });

    if (error) {
      return NextResponse.json(
        {
          error: {
            code: "PASSWORD_UPDATE_FAILED",
            message: error.message || "Failed to update password. Session may have expired.",
            trace_id: traceId,
          },
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      data: {
        success: true,
        message: "Your password has been successfully updated. You may now continue to your workspace.",
      },
      meta: { trace_id: traceId },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Password does not meet complexity requirements or passwords do not match.",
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

    console.error(`[Reset Password API] Error ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while resetting your password. Please try again.",
          trace_id: traceId,
        },
      },
      { status: 500 }
    );
  }
}
