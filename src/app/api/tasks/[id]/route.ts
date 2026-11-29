import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import { getTaskById, updateTask, deleteTask } from "@/lib/services/tasks";
import { UpdateTaskSchema } from "@/lib/validation/task";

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
    const task = await getTaskById(authContext.organization.id, id);
    return NextResponse.json({ data: { task } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Task not found";
    return NextResponse.json({ error: message }, { status: 404 });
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
    const body = await req.json();
    const parsed = UpdateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const task = await updateTask(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id,
      {
        title: parsed.data.title,
        description: parsed.data.description,
        contactId: parsed.data.contact_id,
        companyId: parsed.data.company_id,
        dealId: parsed.data.deal_id,
        assignedTo: parsed.data.assigned_to,
        dueAt: parsed.data.due_at,
        priority: parsed.data.priority,
        status: parsed.data.status,
      }
    );

    return NextResponse.json({ data: { task } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update task";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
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
    await deleteTask(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      id
    );

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to delete task";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
