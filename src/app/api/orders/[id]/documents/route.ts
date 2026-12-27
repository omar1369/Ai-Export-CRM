import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  createOrderDocument,
  listOrderDocuments,
} from "@/lib/services/export-documents";
import { CreateOrderDocumentSchema } from "@/lib/validation/export-documents";

export async function GET(
  _req: NextRequest,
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
    const documents = await listOrderDocuments(authContext.organization.id, id);
    return NextResponse.json({ data: { documents } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load export documents";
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
    const contentType = req.headers.get("content-type") || "";
    let rawPayload: Record<string, unknown> = {};
    let fileInfo: { buffer: Uint8Array; filename: string; mimeType: string } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      rawPayload = {
        document_type: formData.get("document_type"),
        title: formData.get("title"),
        shipment_id: formData.get("shipment_id") || null,
        status: formData.get("status") || "issued",
        document_number: formData.get("document_number") || null,
        issued_date: formData.get("issued_date") || null,
        declared_buyer_name: formData.get("declared_buyer_name") || null,
        declared_total_qty: formData.get("declared_total_qty")
          ? Number(formData.get("declared_total_qty"))
          : null,
        declared_weight_kg: formData.get("declared_weight_kg")
          ? Number(formData.get("declared_weight_kg"))
          : null,
        notes: formData.get("notes") || null,
      };
      if (file && file.size > 0) {
        const ab = await file.arrayBuffer();
        fileInfo = {
          buffer: new Uint8Array(ab),
          filename: file.name,
          mimeType: file.type,
        };
      }
    } else {
      rawPayload = await req.json();
    }

    const parsed = CreateOrderDocumentSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid export document payload" },
        { status: 400 }
      );
    }

    const document = await createOrderDocument(
      authContext.organization.id,
      authContext.userId,
      id,
      parsed.data,
      fileInfo
    );

    return NextResponse.json({ data: { document } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save export document";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
