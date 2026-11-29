import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import { getTaskUrgency } from "@/lib/utils/timezone";

export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";

export interface TaskItem {
  id: string;
  organizationId: string;
  contactId: string | null;
  contactName: string | null;
  companyId: string | null;
  companyName: string | null;
  dealId: string | null;
  assignedTo: string;
  assigneeName: string | null;
  createdBy: string;
  creatorName: string | null;
  title: string;
  description: string | null;
  dueAt: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  completedAt: string | null;
  completedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskFilterOptions {
  status?: TaskStatus | "all";
  priority?: TaskPriority | "all";
  assignedTo?: string;
  contactId?: string;
  search?: string;
  urgency?: "overdue" | "due_today" | "upcoming";
  timeZone?: string;
  page?: number;
  limit?: number;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
  assignedTo?: string | null;
  dueAt?: string | null;
  priority?: TaskPriority;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  dealId?: string | null;
  assignedTo?: string;
  dueAt?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
}

/**
 * Lists tasks in an organization with role-aware scoping and filter parameters.
 */
export async function listTasks(
  orgId: string,
  options: TaskFilterOptions = {}
): Promise<{ tasks: TaskItem[]; total: number; totalPages: number; currentPage: number }> {
  const supabase = await createClient();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 25));
  const offset = (page - 1) * limit;

  let query = supabase
    .from("tasks")
    .select(
      `
      id,
      organization_id,
      contact_id,
      external_company_id,
      deal_id,
      assigned_to,
      created_by,
      title,
      description,
      due_at,
      priority,
      status,
      completed_at,
      completed_by,
      created_at,
      updated_at,
      contacts (
        id,
        full_name
      ),
      external_companies (
        id,
        name
      ),
      assignee:profiles!tasks_assigned_to_fkey (
        id,
        full_name
      ),
      creator:profiles!tasks_created_by_fkey (
        id,
        full_name
      )
    `,
      { count: "exact" }
    )
    .eq("organization_id", orgId);

  // Status Filter
  if (options.status && options.status !== "all") {
    query = query.eq("status", options.status);
  }

  // Priority Filter
  if (options.priority && options.priority !== "all") {
    query = query.eq("priority", options.priority);
  }

  // Assignee Filter
  if (options.assignedTo) {
    query = query.eq("assigned_to", options.assignedTo);
  }

  // Contact Filter
  if (options.contactId) {
    query = query.eq("contact_id", options.contactId);
  }

  // Search filter
  if (options.search && options.search.trim()) {
    const s = options.search.trim();
    query = query.ilike("title", `%${s}%`);
  }

  // Order by due date ascending (soonest due first), then created_at
  query = query.order("due_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });

  // Pagination range
  query = query.range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Failed to list tasks: ${error.message}`);
  }

  const rawTasks = (data || []) as unknown as Array<Record<string, unknown>>;
  let tasks: TaskItem[] = rawTasks.map((t) => {
    const contact = t.contacts as { id?: string; full_name?: string } | null;
    const company = t.external_companies as { id?: string; name?: string } | null;
    const assignee = t.assignee as { id?: string; full_name?: string } | null;
    const creator = t.creator as { id?: string; full_name?: string } | null;

    return {
      id: String(t.id),
      organizationId: String(t.organization_id),
      contactId: t.contact_id ? String(t.contact_id) : null,
      contactName: contact?.full_name || null,
      companyId: t.external_company_id ? String(t.external_company_id) : null,
      companyName: company?.name || null,
      dealId: t.deal_id ? String(t.deal_id) : null,
      assignedTo: String(t.assigned_to),
      assigneeName: assignee?.full_name || null,
      createdBy: String(t.created_by),
      creatorName: creator?.full_name || null,
      title: String(t.title),
      description: t.description ? String(t.description) : null,
      dueAt: t.due_at ? String(t.due_at) : null,
      priority: (t.priority as TaskPriority) || "medium",
      status: (t.status as TaskStatus) || "pending",
      completedAt: t.completed_at ? String(t.completed_at) : null,
      completedBy: t.completed_by ? String(t.completed_by) : null,
      createdAt: String(t.created_at),
      updatedAt: String(t.updated_at),
    };
  });

  // Client / options urgency filtering if requested
  if (options.urgency) {
    const tz = options.timeZone || "UTC";
    tasks = tasks.filter((t) => {
      const u = getTaskUrgency(t.dueAt, tz);
      return u === options.urgency;
    });
  }

  const total = count || 0;
  const totalPages = Math.ceil(total / limit) || 1;

  return {
    tasks,
    total,
    totalPages,
    currentPage: page,
  };
}

/**
 * Fetches a single task by ID within an organization.
 */
export async function getTaskById(orgId: string, taskId: string): Promise<TaskItem> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tasks")
    .select(
      `
      id,
      organization_id,
      contact_id,
      external_company_id,
      deal_id,
      assigned_to,
      created_by,
      title,
      description,
      due_at,
      priority,
      status,
      completed_at,
      completed_by,
      created_at,
      updated_at,
      contacts (
        id,
        full_name
      ),
      external_companies (
        id,
        name
      ),
      assignee:profiles!tasks_assigned_to_fkey (
        id,
        full_name
      ),
      creator:profiles!tasks_created_by_fkey (
        id,
        full_name
      )
    `
    )
    .eq("organization_id", orgId)
    .eq("id", taskId)
    .single();

  if (error || !data) {
    throw new Error("Task not found or inaccessible");
  }

  const t = data as unknown as Record<string, unknown>;
  const contact = t.contacts as { id?: string; full_name?: string } | null;
  const company = t.external_companies as { id?: string; name?: string } | null;
  const assignee = t.assignee as { id?: string; full_name?: string } | null;
  const creator = t.creator as { id?: string; full_name?: string } | null;

  return {
    id: String(t.id),
    organizationId: String(t.organization_id),
    contactId: t.contact_id ? String(t.contact_id) : null,
    contactName: contact?.full_name || null,
    companyId: t.external_company_id ? String(t.external_company_id) : null,
    companyName: company?.name || null,
    dealId: t.deal_id ? String(t.deal_id) : null,
    assignedTo: String(t.assigned_to),
    assigneeName: assignee?.full_name || null,
    createdBy: String(t.created_by),
    creatorName: creator?.full_name || null,
    title: String(t.title),
    description: t.description ? String(t.description) : null,
    dueAt: t.due_at ? String(t.due_at) : null,
    priority: (t.priority as TaskPriority) || "medium",
    status: (t.status as TaskStatus) || "pending",
    completedAt: t.completed_at ? String(t.completed_at) : null,
    completedBy: t.completed_by ? String(t.completed_by) : null,
    createdAt: String(t.created_at),
    updatedAt: String(t.updated_at),
  };
}

/**
 * Creates a new task.
 */
export async function createTask(
  orgId: string,
  userId: string,
  userRole: Role,
  input: CreateTaskInput
): Promise<TaskItem> {
  const supabase = await createClient();

  // Assignment rule: If not admin/manager, default to caller's userId if not provided
  const assignedTo = input.assignedTo || userId;

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      organization_id: orgId,
      created_by: userId,
      assigned_to: assignedTo,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      contact_id: input.contactId || null,
      external_company_id: input.companyId || null,
      deal_id: input.dealId || null,
      due_at: input.dueAt || null,
      priority: input.priority || "medium",
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create task: ${error?.message || "Unknown error"}`);
  }

  return getTaskById(orgId, data.id);
}

/**
 * Updates a task. Enforces that employees can only modify tasks assigned to them or created by them.
 * Managers and Admins can update any task in the organization.
 */
export async function updateTask(
  orgId: string,
  userId: string,
  userRole: Role,
  taskId: string,
  input: UpdateTaskInput
): Promise<TaskItem> {
  const existing = await getTaskById(orgId, taskId);

  // Role authorization
  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isAssignee = existing.assignedTo === userId;
  const isCreator = existing.createdBy === userId;

  if (!isManagerOrAdmin && !isAssignee && !isCreator) {
    throw new ForbiddenError("You can only modify tasks assigned to you or created by you.");
  }

  // Employee reassign restriction: only manager/admin or task creator can reassign to another user
  if (input.assignedTo && input.assignedTo !== existing.assignedTo && !isManagerOrAdmin && !isCreator) {
    throw new ForbiddenError("Only managers or the task creator can reassign this task to another member.");
  }

  const supabase = await createClient();
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.description !== undefined) updates.description = input.description?.trim() || null;
  if (input.dueAt !== undefined) updates.due_at = input.dueAt;
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.assignedTo !== undefined) updates.assigned_to = input.assignedTo;
  if (input.contactId !== undefined) updates.contact_id = input.contactId;
  if (input.companyId !== undefined) updates.external_company_id = input.companyId;
  if (input.dealId !== undefined) updates.deal_id = input.dealId;

  // Status transitions
  if (input.status !== undefined) {
    updates.status = input.status;
    if (input.status === "completed" && existing.status !== "completed") {
      updates.completed_at = new Date().toISOString();
      updates.completed_by = userId;
    } else if (input.status !== "completed" && existing.status === "completed") {
      updates.completed_at = null;
      updates.completed_by = null;
    }
  }

  const { error } = await supabase
    .from("tasks")
    .update(updates)
    .eq("organization_id", orgId)
    .eq("id", taskId);

  if (error) {
    throw new Error(`Failed to update task: ${error.message}`);
  }

  return getTaskById(orgId, taskId);
}

/**
 * Deletes a task. Only creator or manager/admin can delete tasks.
 */
export async function deleteTask(
  orgId: string,
  userId: string,
  userRole: Role,
  taskId: string
): Promise<void> {
  const existing = await getTaskById(orgId, taskId);

  const isManagerOrAdmin = userRole === "admin" || userRole === "manager";
  const isCreator = existing.createdBy === userId;

  if (!isManagerOrAdmin && !isCreator) {
    throw new ForbiddenError("You can only delete tasks created by you or managed by your role.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", taskId);

  if (error) {
    throw new Error(`Failed to delete task: ${error.message}`);
  }
}

/**
 * Aggregates follow-up buckets for the Follow-ups center:
 * - dueToday: tasks due today in target timezone
 * - overdue: uncompleted tasks past due
 * - upcoming: tasks due tomorrow or later
 * - completed: recently completed tasks
 */
export async function getFollowUpBuckets(
  orgId: string,
  userId?: string,
  timeZone: string = "UTC"
): Promise<{
  dueToday: TaskItem[];
  overdue: TaskItem[];
  upcoming: TaskItem[];
  recentlyCompleted: TaskItem[];
  counts: {
    dueToday: number;
    overdue: number;
    upcoming: number;
    recentlyCompleted: number;
  };
}> {
  // Fetch active tasks
  const result = await listTasks(orgId, {
    assignedTo: userId,
    limit: 100,
  });

  const dueToday: TaskItem[] = [];
  const overdue: TaskItem[] = [];
  const upcoming: TaskItem[] = [];
  const recentlyCompleted: TaskItem[] = [];

  for (const t of result.tasks) {
    if (t.status === "completed") {
      recentlyCompleted.push(t);
      continue;
    }
    if (t.status === "cancelled") {
      continue;
    }

    const urgency = getTaskUrgency(t.dueAt, timeZone);
    if (urgency === "due_today") {
      dueToday.push(t);
    } else if (urgency === "overdue") {
      overdue.push(t);
    } else {
      upcoming.push(t);
    }
  }

  return {
    dueToday,
    overdue,
    upcoming,
    recentlyCompleted,
    counts: {
      dueToday: dueToday.length,
      overdue: overdue.length,
      upcoming: upcoming.length,
      recentlyCompleted: recentlyCompleted.length,
    },
  };
}
