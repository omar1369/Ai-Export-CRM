import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { listTasks, createTask, TaskPriority, TaskStatus } from "@/lib/services/tasks";
import { CreateTaskSchema } from "@/lib/validation/task";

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
    const search = searchParams.get("search") || undefined;
    const status = (searchParams.get("status") as TaskStatus | "all") || undefined;
    const priority = (searchParams.get("priority") as TaskPriority | "all") || undefined;
    const assignedTo = searchParams.get("assignedTo") || undefined;
    const contactId = searchParams.get("contactId") || undefined;
    const urgency = searchParams.get("urgency") as "overdue" | "due_today" | "upcoming" | undefined;
    const timeZone = searchParams.get("timeZone") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "25", 10);

    const result = await listTasks(authContext.organization.id, {
      search,
      status,
      priority,
      assignedTo,
      contactId,
      urgency,
      timeZone,
      page,
      limit,
    });

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch tasks";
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

    const body = await req.json();
    const parsed = CreateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const task = await createTask(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      {
        title: parsed.data.title,
        description: parsed.data.description,
        contactId: parsed.data.contact_id,
        companyId: parsed.data.company_id,
        dealId: parsed.data.deal_id,
        assignedTo: parsed.data.assigned_to,
        dueAt: parsed.data.due_at,
        priority: parsed.data.priority,
      }
    );

    return NextResponse.json({ data: { task } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create task";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
