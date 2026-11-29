import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createOrganizationWithAdmin } from "@/lib/services/organization";
import { ACTIVE_ORG_COOKIE } from "@/lib/auth/authorization";
import { ZodError } from "zod";

export async function POST(req: NextRequest) {
  const traceId = `reg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    // 1. Check if public registration is enabled (governed by DEC-05)
    const enablePublicRegistration = process.env.ENABLE_PUBLIC_REGISTRATION !== "false";
    if (!enablePublicRegistration) {
      return NextResponse.json(
        {
          error: {
            code: "REGISTRATION_DISABLED",
            message:
              "Self-service registration is currently invitation-only. Please contact sales to request an organization demo.",
            trace_id: traceId,
          },
        },
        { status: 403 }
      );
    }

    // 2. Validate payload
    const body = await req.json();
    const validated = registerSchema.parse(body);

    // 3. Create user in Supabase Auth via admin client (or server client)
    const adminClient = createAdminClient();
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email: validated.email,
      password: validated.password,
      email_confirm: true, // Auto-confirm in development/pilot or trigger Supabase email template
      user_metadata: {
        full_name: validated.full_name,
      },
    });

    if (authError || !authData.user) {
      const isDuplicate = authError?.message?.toLowerCase().includes("already registered");
      return NextResponse.json(
        {
          error: {
            code: isDuplicate ? "EMAIL_ALREADY_EXISTS" : "REGISTRATION_FAILED",
            message: isDuplicate
              ? "An account with this email address already exists. Please sign in instead."
              : authError?.message || "Failed to create account.",
            trace_id: traceId,
          },
        },
        { status: 400 }
      );
    }

    const userId = authData.user.id;

    // 4. Create Organization and first Admin membership safely
    const org = await createOrganizationWithAdmin({
      name: validated.organization_name,
      userId,
      userFullName: validated.full_name,
    });

    // 5. Establish browser session if password is provided
    const userClient = await createClient();
    await userClient.auth.signInWithPassword({
      email: validated.email,
      password: validated.password,
    });

    const response = NextResponse.json({
      data: {
        success: true,
        user_id: userId,
        email: validated.email,
        organization: {
          id: org.organizationId,
          name: org.name,
          slug: org.slug,
          role: org.role,
        },
        message: "Organization workspace successfully created.",
      },
      meta: { trace_id: traceId },
    });

    // Set active organization cookie
    response.cookies.set(ACTIVE_ORG_COOKIE, org.organizationId, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return response;
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Please correct the highlighted form errors.",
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

    console.error(`[Register API] Error ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred during workspace creation. Please try again.",
          trace_id: traceId,
        },
      },
      { status: 500 }
    );
  }
}
