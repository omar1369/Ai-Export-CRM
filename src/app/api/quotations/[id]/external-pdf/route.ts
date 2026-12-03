import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import {
  attachExternalQuotationPdf,
  getQuotationById,
} from "@/lib/services/quotations";

const MAX_PDF_BYTES = 15 * 1024 * 1024;

function isPdfMagicBytes(buffer: Uint8Array): boolean {
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d // -
  );
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const quotation = await getQuotationById(authContext.organization.id, id, {
      callerRole: authContext.role,
      callerPermissions: authContext.permissions,
    });

    if (!quotation.externalPdfPath) {
      return NextResponse.json({ error: "No external PDF attached" }, { status: 404 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("quotation-files")
      .createSignedUrl(quotation.externalPdfPath, 300);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: error?.message || "Failed to generate PDF download link" },
        { status: 400 }
      );
    }

    return NextResponse.json({ data: { signedUrl: data.signedUrl } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load PDF link";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Missing PDF file" }, { status: 400 });
    }

    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "External PDF must be 15 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    if (!isPdfMagicBytes(buffer)) {
      return NextResponse.json(
        { error: "Uploaded file is not a valid PDF document." },
        { status: 400 }
      );
    }

    const safeFileName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
    const storagePath = `${authContext.organization.id}/${id}/external_${Date.now()}_${safeFileName}`;

    const supabase = await createClient();
    const { error: uploadError } = await supabase.storage
      .from("quotation-files")
      .upload(storagePath, buffer, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 400 }
      );
    }

    await attachExternalQuotationPdf(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      safeFileName,
      storagePath
    );

    return NextResponse.json({
      data: { storagePath, fileName: safeFileName },
    });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to upload external PDF";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
