import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  deleteOrderDocument,
  getOrderDocumentSignedUrl,
  updateOrderDocument,
} from "@/lib/services/export-documents";
import { UpdateOrderDocumentSchema } from "@/lib/validation/export-documents";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id, docId } = await params;
    const signedUrl = await getOrderDocumentSignedUrl(
      authContext.organization.id,
      id,
      docId
    );
    return NextResponse.json({ data: { signedUrl } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Document preview unavailable";
    return NextResponse.json({ error: message }, { status: 404 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id, docId } = await params;
    const body = await req.json();
    const parsed = UpdateOrderDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const document = await updateOrderDocument(
      authContext.organization.id,
      authContext.userId,
      id,
      docId,
      parsed.data
    );
    return NextResponse.json({ data: { document } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update document";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id, docId } = await params;
    await deleteOrderDocument(authContext.organization.id, id, docId);
    return NextResponse.json({ data: { deleted: true } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete document";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
