import { NextRequest, NextResponse } from "next/server";
import { buildBuyerSafeQuotationPdf } from "@/lib/services/portal";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const { searchParams } = new URL(req.url);
    const quotationId = searchParams.get("quotationId");
    if (!quotationId) {
      return NextResponse.json({ error: "Missing quotationId" }, { status: 400 });
    }

    const result = await buildBuyerSafeQuotationPdf(token, quotationId);
    if (!result) {
      return NextResponse.json(
        { error: "Quotation PDF unavailable or link expired." },
        { status: 404 }
      );
    }

    const safeName = result.filename.replace(/[^A-Za-z0-9._-]/g, "_");
    return new NextResponse(new Uint8Array(result.pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load quotation PDF." },
      { status: 400 }
    );
  }
}
