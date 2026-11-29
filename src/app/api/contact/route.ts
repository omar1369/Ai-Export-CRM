import { NextRequest, NextResponse } from "next/server";
import { contactFormSchema } from "@/lib/validation/contact";
import { ZodError } from "zod";

// In-memory sliding window rate limiter: IP -> array of request timestamps
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(ip) || [];
  const validTimestamps = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);

  if (validTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    rateLimitMap.set(ip, validTimestamps);
    return true;
  }

  validTimestamps.push(now);
  rateLimitMap.set(ip, validTimestamps);
  return false;
}

export async function POST(req: NextRequest) {
  const traceId = `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  try {
    // 1. IP extraction and rate limiting
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : "127.0.0.1";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many inquiries submitted from this IP. Please wait a few minutes before trying again.",
            trace_id: traceId,
          },
        },
        { status: 429, headers: { "Retry-After": "600" } }
      );
    }

    // 2. Parse payload
    const body = await req.json();

    // 3. Honeypot check (Spam defense)
    if (body.honeypot && body.honeypot.trim().length > 0) {
      // Silently accept spam to confuse automated bots
      return NextResponse.json({
        data: {
          success: true,
          inquiry_id: traceId,
          message: "Thank you for your inquiry. Our team will contact you shortly.",
        },
      });
    }

    // 4. Validate with Zod
    const validatedData = contactFormSchema.parse(body);

    // 5. Destination dispatch logic
    const destination = process.env.CONTACT_FORM_DESTINATION;
    if (destination) {
      // If destination email is configured in environment, log dispatch
      console.log(`[Contact API] Dispatching inquiry ${traceId} to configured destination: ${destination}`);
    } else {
      // In development / pre-configuration, record structured inquiry in server logs
      console.log(`[Contact API] Inquiry ${traceId} received (no CONTACT_FORM_DESTINATION set):`, {
        name: validatedData.full_name,
        company: validatedData.company_name,
        team_size: validatedData.team_size,
        plan: validatedData.interested_plan,
      });
    }

    return NextResponse.json({
      data: {
        success: true,
        inquiry_id: traceId,
        message: "Thank you for reaching out. An export solutions architect will be in touch within 1 business day.",
      },
      meta: {
        trace_id: traceId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      const issues = error.issues || (error as unknown as { errors?: Array<{ path: (string | number)[]; message: string }> }).errors || [];
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Please correct the highlighted form errors.",
            trace_id: traceId,
            details: issues.map((e) => ({
              field: e.path.join("."),
              issue: e.message,
            })),
          },
        },
        { status: 400 }
      );
    }

    console.error(`[Contact API] Unexpected error for ${traceId}:`, error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while processing your request. Please try again later.",
          trace_id: traceId,
        },
      },
      { status: 500 }
    );
  }
}
