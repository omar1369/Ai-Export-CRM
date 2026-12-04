import { NextRequest, NextResponse } from "next/server";
import { getBuyerSafeArtworkSignedUrl } from "@/lib/services/portal";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const { searchParams } = new URL(req.url);
    const artworkId = searchParams.get("artworkId");
    if (!artworkId) {
      return NextResponse.json({ error: "Missing artworkId" }, { status: 400 });
    }

    const signedUrl = await getBuyerSafeArtworkSignedUrl(token, artworkId);
    if (!signedUrl) {
      return NextResponse.json(
        { error: "Artwork proof unavailable or link expired." },
        { status: 404 }
      );
    }

    return NextResponse.redirect(signedUrl);
  } catch {
    return NextResponse.json(
      { error: "Unable to preview artwork proof." },
      { status: 400 }
    );
  }
}
