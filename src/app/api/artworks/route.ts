import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { createArtworkRecord, listArtworks } from "@/lib/services/artworks";
import { CreateArtworkSchema } from "@/lib/validation/artworks";

const MAX_ARTWORK_BYTES = 20 * 1024 * 1024;

function detectAllowedArtworkMime(buffer: Uint8Array): string | null {
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "application/pdf";
  }
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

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
    const dealId = searchParams.get("dealId") || undefined;
    const status = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;

    const artworks = await listArtworks(authContext.organization.id, {
      dealId,
      status,
      search,
    });

    return NextResponse.json({ data: { artworks } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch artworks";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "Missing artwork file" }, { status: 400 });
      }
      if (file.size > MAX_ARTWORK_BYTES) {
        return NextResponse.json(
          { error: "Artwork file must be 20 MB or smaller." },
          { status: 400 }
        );
      }

      const buffer = new Uint8Array(await file.arrayBuffer());
      const detectedMime = detectAllowedArtworkMime(buffer);
      if (!detectedMime) {
        return NextResponse.json(
          { error: "Artwork file must be a valid PDF, PNG, JPEG, or WebP file." },
          { status: 400 }
        );
      }

      const safeFileName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
      const storagePath = `${authContext.organization.id}/art_${Date.now()}_${safeFileName}`;

      const supabase = await createClient();
      const { error: uploadError } = await supabase.storage
        .from("artwork-files")
        .upload(storagePath, buffer, {
          contentType: detectedMime,
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: `Artwork upload failed: ${uploadError.message}` },
          { status: 400 }
        );
      }

      const parsed = CreateArtworkSchema.safeParse({
        deal_id: (formData.get("deal_id") as string) || null,
        contact_id: (formData.get("contact_id") as string) || null,
        sku_code: (formData.get("sku_code") as string) || null,
        product_name: (formData.get("product_name") as string) || "",
        packaging_format: (formData.get("packaging_format") as string) || null,
        confirmed_production_date:
          (formData.get("confirmed_production_date") as string) || null,
        confirmed_dispatch_date:
          (formData.get("confirmed_dispatch_date") as string) || null,
        file_name: safeFileName,
        storage_path: storagePath,
        mime_type: detectedMime,
        file_size_bytes: file.size,
        change_notes: (formData.get("change_notes") as string) || null,
      });

      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid artwork fields" },
          { status: 400 }
        );
      }

      const artwork = await createArtworkRecord(
        authContext.organization.id,
        authContext.userId,
        parsed.data
      );
      return NextResponse.json({ data: { artwork } }, { status: 201 });
    }

    const body = await req.json();
    const parsed = CreateArtworkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid artwork payload" },
        { status: 400 }
      );
    }

    const artwork = await createArtworkRecord(
      authContext.organization.id,
      authContext.userId,
      parsed.data
    );

    return NextResponse.json({ data: { artwork } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create artwork";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
