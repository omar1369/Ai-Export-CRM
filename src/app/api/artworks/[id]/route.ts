import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";
import { listArtworks, updateArtworkRecord } from "@/lib/services/artworks";
import { UpdateArtworkSchema } from "@/lib/validation/artworks";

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

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const requestedPath = searchParams.get("path");

    const artworks = await listArtworks(authContext.organization.id);
    const artwork = artworks.find((a) => a.id === id);
    if (!artwork) {
      return NextResponse.json({ error: "Artwork not found" }, { status: 404 });
    }

    const targetPath = requestedPath || artwork.versions[0]?.storagePath;
    if (!targetPath) {
      return NextResponse.json({ error: "No artwork file available" }, { status: 404 });
    }

    // Security check: ensure requested path belongs to this artwork record
    const matchesVersion = artwork.versions.some((v) => v.storagePath === targetPath);
    if (!matchesVersion) {
      return NextResponse.json({ error: "Invalid file path for artwork" }, { status: 403 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from("artwork-files")
      .createSignedUrl(targetPath, 300);

    if (error || !data?.signedUrl) {
      return NextResponse.json(
        { error: error?.message || "Failed to sign artwork URL" },
        { status: 400 }
      );
    }

    return NextResponse.json({ data: { signedUrl: data.signedUrl } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch artwork URL";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(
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
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "Missing replacement artwork file" }, { status: 400 });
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
          { error: "Replacement file must be a valid PDF, PNG, JPEG, or WebP file." },
          { status: 400 }
        );
      }

      const safeFileName = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
      const storagePath = `${authContext.organization.id}/${id}_v_${Date.now()}_${safeFileName}`;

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

      const artwork = await updateArtworkRecord(
        authContext.organization.id,
        authContext.userId,
        authContext.role,
        id,
        {
          new_version: {
            file_name: safeFileName,
            storage_path: storagePath,
            mime_type: detectedMime,
            file_size_bytes: file.size,
            change_notes: (formData.get("change_notes") as string) || null,
          },
        }
      );

      return NextResponse.json({ data: { artwork } });
    }

    const body = await req.json();
    const parsed = UpdateArtworkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid artwork update" },
        { status: 400 }
      );
    }

    const artwork = await updateArtworkRecord(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      parsed.data
    );

    return NextResponse.json({ data: { artwork } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update artwork";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
