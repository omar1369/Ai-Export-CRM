import { NextRequest, NextResponse } from "next/server";
import { PublicUnsubscribeSchema } from "@/lib/validation/outreach";
import {
  getPublicUnsubscribeInfo,
  processPublicUnsubscribe,
} from "@/lib/services/outreach";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const info = await getPublicUnsubscribeInfo(token);
    if (!info) {
      return NextResponse.json(
        { error: "Unsubscribe link is invalid or unrecognized." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: info });
  } catch {
    return NextResponse.json(
      { error: "Unable to resolve unsubscribe link." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = PublicUnsubscribeSchema.safeParse(body || {});
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid unsubscribe payload" },
        { status: 400 }
      );
    }

    const updated = await processPublicUnsubscribe(token, parsed.data.reason);
    if (!updated) {
      return NextResponse.json(
        { error: "Unsubscribe link is invalid or unrecognized." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: updated });
  } catch {
    return NextResponse.json(
      { error: "Unable to process unsubscribe request." },
      { status: 500 }
    );
  }
}
