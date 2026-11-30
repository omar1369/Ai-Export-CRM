import { createClient } from "@/lib/supabase/server";
import { Role } from "@/lib/auth/authorization";
import { NotificationCategory, CreateNotificationInput } from "@/lib/validation/notification";

export interface NotificationItem {
  id: string;
  organizationId: string;
  recipientUserId: string;
  title: string;
  message: string;
  linkUrl: string | null;
  category: NotificationCategory;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResult {
  notifications: NotificationItem[];
  total: number;
  unreadCount: number;
  totalPages: number;
  currentPage: number;
}

export interface DestinationAccessResult {
  accessible: boolean;
  targetUrl: string;
  reason?: string;
}

/**
 * Lists notifications for the authenticated user within their active organization.
 */
export async function listNotifications(
  orgId: string,
  userId: string,
  options: {
    isRead?: boolean;
    category?: NotificationCategory;
    page?: number;
    limit?: number;
  } = {}
): Promise<NotificationListResult> {
  const supabase = await createClient();
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 20));
  const offset = (page - 1) * limit;

  let query = supabase
    .from("notifications")
    .select(
      `
      id,
      organization_id,
      recipient_user_id,
      title,
      message,
      link_url,
      category,
      is_read,
      created_at
    `,
      { count: "exact" }
    )
    .eq("organization_id", orgId)
    .eq("recipient_user_id", userId);

  if (options.isRead !== undefined) {
    query = query.eq("is_read", options.isRead);
  }

  if (options.category) {
    query = query.eq("category", options.category);
  }

  query = query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) {
    throw new Error(`Failed to list notifications: ${error.message}`);
  }

  const unreadCount = await getUnreadNotificationsCount(orgId, userId);

  const raw = (data || []) as unknown as Array<Record<string, unknown>>;
  const notifications: NotificationItem[] = raw.map((n) => ({
    id: String(n.id),
    organizationId: String(n.organization_id),
    recipientUserId: String(n.recipient_user_id),
    title: String(n.title),
    message: String(n.message),
    linkUrl: n.link_url ? String(n.link_url) : null,
    category: (n.category as NotificationCategory) || "general",
    isRead: Boolean(n.is_read),
    createdAt: String(n.created_at),
  }));

  const total = count || 0;

  return {
    notifications,
    total,
    unreadCount,
    totalPages: Math.ceil(total / limit) || 1,
    currentPage: page,
  };
}

/**
 * Returns the unread notification count for the user in the organization.
 */
export async function getUnreadNotificationsCount(
  orgId: string,
  userId: string
): Promise<number> {
  const supabase = await createClient();

  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("recipient_user_id", userId)
    .eq("is_read", false);

  if (error) {
    return 0;
  }

  return count || 0;
}

/**
 * Marks a single notification as read.
 */
export async function markNotificationAsRead(
  orgId: string,
  userId: string,
  notificationId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("organization_id", orgId)
    .eq("recipient_user_id", userId)
    .eq("id", notificationId);

  if (error) {
    throw new Error(`Failed to update notification: ${error.message}`);
  }
}

/**
 * Marks all notifications as read for the user in the organization.
 */
export async function markAllNotificationsAsRead(
  orgId: string,
  userId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("organization_id", orgId)
    .eq("recipient_user_id", userId)
    .eq("is_read", false);

  if (error) {
    throw new Error(`Failed to mark all notifications as read: ${error.message}`);
  }
}

/**
 * Deletes a single notification.
 */
export async function deleteNotification(
  orgId: string,
  userId: string,
  notificationId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("organization_id", orgId)
    .eq("recipient_user_id", userId)
    .eq("id", notificationId);

  if (error) {
    throw new Error(`Failed to delete notification: ${error.message}`);
  }
}

/**
 * Dispatches an in-app notification.
 */
export async function createNotification(
  orgId: string,
  input: CreateNotificationInput
): Promise<NotificationItem> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      organization_id: orgId,
      recipient_user_id: input.recipient_user_id,
      title: input.title.trim(),
      message: input.message.trim(),
      link_url: input.link_url || null,
      category: input.category || "general",
      is_read: false,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(`Failed to create notification: ${error?.message || "Unknown error"}`);
  }

  const n = data as unknown as Record<string, unknown>;
  return {
    id: String(n.id),
    organizationId: String(n.organization_id),
    recipientUserId: String(n.recipient_user_id),
    title: String(n.title),
    message: String(n.message),
    linkUrl: n.link_url ? String(n.link_url) : null,
    category: (n.category as NotificationCategory) || "general",
    isRead: Boolean(n.is_read),
    createdAt: String(n.created_at),
  };
}

/**
 * Verifies that the destination record of a notification link is accessible to the user
 * before performing navigation. Prevents permission crashes or unauthorized entity leaks.
 */
export async function verifyDestinationRecordAccess(
  orgId: string,
  userId: string,
  userRole: Role,
  linkUrl: string | null
): Promise<DestinationAccessResult> {
  if (!linkUrl || !linkUrl.startsWith("/")) {
    return { accessible: false, targetUrl: "/app/notifications", reason: "Invalid link URL" };
  }

  const supabase = await createClient();

  // Match /app/tasks/[id]
  const taskMatch = linkUrl.match(/^\/app\/tasks\/([a-zA-Z0-9-]+)$/);
  if (taskMatch) {
    const taskId = taskMatch[1];
    const { data } = await supabase
      .from("tasks")
      .select("id, organization_id")
      .eq("organization_id", orgId)
      .eq("id", taskId)
      .maybeSingle();

    if (!data) {
      return {
        accessible: false,
        targetUrl: "/app/tasks",
        reason: "The referenced task no longer exists or belongs to another organization.",
      };
    }
    return { accessible: true, targetUrl: linkUrl };
  }

  // Match /app/deals/[id]
  const dealMatch = linkUrl.match(/^\/app\/deals\/([a-zA-Z0-9-]+)$/);
  if (dealMatch) {
    const dealId = dealMatch[1];
    const { data } = await supabase
      .from("deals")
      .select("id, organization_id")
      .eq("organization_id", orgId)
      .eq("id", dealId)
      .maybeSingle();

    if (!data) {
      return {
        accessible: false,
        targetUrl: "/app/pipeline",
        reason: "The referenced deal is not accessible or has been removed.",
      };
    }
    return { accessible: true, targetUrl: linkUrl };
  }

  // Match /app/contacts/[id]
  const contactMatch = linkUrl.match(/^\/app\/contacts\/([a-zA-Z0-9-]+)$/);
  if (contactMatch) {
    const contactId = contactMatch[1];
    const { data } = await supabase
      .from("contacts")
      .select("id, organization_id")
      .eq("organization_id", orgId)
      .eq("id", contactId)
      .maybeSingle();

    if (!data) {
      return {
        accessible: false,
        targetUrl: "/app/contacts",
        reason: "The referenced contact does not exist or access is restricted.",
      };
    }
    return { accessible: true, targetUrl: linkUrl };
  }

  // Match /app/companies/[id]
  const companyMatch = linkUrl.match(/^\/app\/companies\/([a-zA-Z0-9-]+)$/);
  if (companyMatch) {
    const companyId = companyMatch[1];
    const { data } = await supabase
      .from("external_companies")
      .select("id, organization_id")
      .eq("organization_id", orgId)
      .eq("id", companyId)
      .maybeSingle();

    if (!data) {
      return {
        accessible: false,
        targetUrl: "/app/companies",
        reason: "The referenced company does not exist or access is restricted.",
      };
    }
    return { accessible: true, targetUrl: linkUrl };
  }

  // General app sections are accessible to active members
  return { accessible: true, targetUrl: linkUrl };
}
