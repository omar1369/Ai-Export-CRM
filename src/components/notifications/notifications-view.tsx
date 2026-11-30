"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  CheckSquare,
  User,
  Sparkles,
  Shield,
  Trash2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { NotificationItem, NotificationListResult } from "@/lib/services/notifications";
import { NotificationCategory } from "@/lib/validation/notification";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface NotificationsViewProps {
  initialData: NotificationListResult;
  currentUserId: string;
}

const CATEGORY_CONFIG: Record<
  NotificationCategory,
  {
    icon: React.ElementType;
    colorClass: string;
    bgClass: string;
    label: string;
  }
> = {
  general: {
    icon: Bell,
    colorClass: "text-slate-600 dark:text-slate-300",
    bgClass: "bg-slate-100 dark:bg-slate-800",
    label: "General",
  },
  task_assignment: {
    icon: CheckSquare,
    colorClass: "text-blue-600 dark:text-blue-400",
    bgClass: "bg-blue-100 dark:bg-blue-950",
    label: "Task Assignment",
  },
  task_due: {
    icon: Clock,
    colorClass: "text-amber-600 dark:text-amber-400",
    bgClass: "bg-amber-100 dark:bg-amber-950",
    label: "Due Reminder",
  },
  task_overdue: {
    icon: AlertCircle,
    colorClass: "text-rose-600 dark:text-rose-400",
    bgClass: "bg-rose-100 dark:bg-rose-950",
    label: "Overdue Task",
  },
  contact_assignment: {
    icon: User,
    colorClass: "text-indigo-600 dark:text-indigo-400",
    bgClass: "bg-indigo-100 dark:bg-indigo-950",
    label: "Contact Reassignment",
  },
  ai_proposal_ready: {
    icon: Sparkles,
    colorClass: "text-emerald-600 dark:text-emerald-400",
    bgClass: "bg-emerald-100 dark:bg-emerald-950",
    label: "AI Proposal Ready",
  },
  ai_proposal_failed: {
    icon: AlertCircle,
    colorClass: "text-rose-600 dark:text-rose-400",
    bgClass: "bg-rose-100 dark:bg-rose-950",
    label: "AI Processing Alert",
  },
  team_invitation: {
    icon: Shield,
    colorClass: "text-purple-600 dark:text-purple-400",
    bgClass: "bg-purple-100 dark:bg-purple-950",
    label: "Workspace Invitation",
  },
  role_change: {
    icon: Shield,
    colorClass: "text-purple-600 dark:text-purple-400",
    bgClass: "bg-purple-100 dark:bg-purple-950",
    label: "Role Adjustment",
  },
};

export function NotificationsView({
  initialData,
}: NotificationsViewProps) {
  const router = useRouter();
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(initialData.notifications);
  const [unreadCount, setUnreadCount] = React.useState(initialData.unreadCount);
  const [filterUnreadOnly, setFilterUnreadOnly] = React.useState(false);
  const [selectedCategory, setSelectedCategory] = React.useState<NotificationCategory | "all">("all");
  const [verifyingId, setVerifyingId] = React.useState<string | null>(null);
  const [accessAlert, setAccessAlert] = React.useState<{ id: string; message: string } | null>(null);

  // Reload notifications from API
  const refreshNotifications = React.useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterUnreadOnly) params.set("isRead", "false");
      if (selectedCategory !== "all") params.set("category", selectedCategory);

      const res = await fetch(`/api/notifications?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setNotifications(json.data.notifications);
          setUnreadCount(json.data.unreadCount);
        }
      }
    } catch (err) {
      console.error("Failed to refresh notifications:", err);
    }
  }, [filterUnreadOnly, selectedCategory]);

  React.useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Mark single as read
  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await fetch(`/api/notifications/${id}`, { method: "PATCH" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error("Failed to mark as read:", err);
    }
  };

  // Mark all as read
  const handleMarkAllAsRead = async () => {
    try {
      await fetch("/api/notifications", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  // Delete notification
  const handleDeleteNotification = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      router.refresh();
    } catch (err) {
      console.error("Failed to delete notification:", err);
    }
  };

  // Handle Notification Click with Destination Access Verification
  const handleNotificationClick = async (notification: NotificationItem) => {
    setAccessAlert(null);

    // If already read, don't re-trigger PATCH
    if (!notification.isRead) {
      handleMarkAsRead(notification.id);
    }

    if (!notification.linkUrl) return;

    setVerifyingId(notification.id);
    try {
      const res = await fetch("/api/notifications/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkUrl: notification.linkUrl }),
      });

      if (!res.ok) {
        throw new Error("Access verification failed");
      }

      const json = await res.json();
      if (json.data?.accessible) {
        router.push(json.data.targetUrl);
      } else {
        setAccessAlert({
          id: notification.id,
          message:
            json.data?.reason ||
            "The destination record is not accessible, has been deleted, or belongs to another workspace.",
        });
      }
    } catch {
      setAccessAlert({
        id: notification.id,
        message: "Unable to verify destination record access. Please check your network connection.",
      });
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <Bell className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Notifications</h1>
            {unreadCount > 0 && (
              <Badge variant="default" className="text-xs">
                {unreadCount} unread
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            In-app activity alerts for assigned leads, due follow-ups, AI extraction proposals, and workspace events.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="gap-1.5 text-xs"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All as Read
            </Button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-sm">
        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant={selectedCategory === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory("all")}
            className="h-7 text-xs px-2.5"
          >
            All Alerts
          </Button>
          <Button
            variant={selectedCategory === "task_assignment" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory("task_assignment")}
            className="h-7 text-xs px-2.5"
          >
            Tasks
          </Button>
          <Button
            variant={selectedCategory === "contact_assignment" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory("contact_assignment")}
            className="h-7 text-xs px-2.5"
          >
            Leads
          </Button>
          <Button
            variant={selectedCategory === "ai_proposal_ready" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory("ai_proposal_ready")}
            className="h-7 text-xs px-2.5"
          >
            AI Proposals
          </Button>
          <Button
            variant={selectedCategory === "role_change" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory("role_change")}
            className="h-7 text-xs px-2.5"
          >
            Team & Roles
          </Button>
        </div>

        {/* Unread Toggle */}
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-muted-foreground">
            <input
              type="checkbox"
              checked={filterUnreadOnly}
              onChange={(e) => setFilterUnreadOnly(e.target.checked)}
              className="rounded border-input text-primary focus:ring-primary h-3.5 w-3.5"
            />
            <span>Unread only</span>
          </label>
        </div>
      </div>

      {/* Notifications List */}
      <Card className="divide-y divide-border overflow-hidden border">
        {notifications.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Check className="h-5 w-5 text-emerald-600" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">All caught up</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {filterUnreadOnly
                ? "You have no unread notifications right now."
                : "No activity notifications found in this view."}
            </p>
          </div>
        ) : (
          notifications.map((n) => {
            const cfg = CATEGORY_CONFIG[n.category] || CATEGORY_CONFIG.general;
            const Icon = cfg.icon;
            const isVerifying = verifyingId === n.id;
            const hasAlert = accessAlert?.id === n.id;

            return (
              <div
                key={n.id}
                onClick={() => handleNotificationClick(n)}
                className={`p-4 transition-colors flex items-start justify-between gap-4 cursor-pointer hover:bg-muted/40 ${
                  !n.isRead ? "bg-primary/5 dark:bg-primary/10" : ""
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {/* Category Icon */}
                  <div className={`p-2 rounded-lg shrink-0 ${cfg.bgClass} ${cfg.colorClass}`}>
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-foreground truncate">{n.title}</span>
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-primary shrink-0" title="Unread" />
                      )}
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 capitalize">
                        {cfg.label}
                      </Badge>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                      {n.message}
                    </p>

                    {/* Access Verification Alert */}
                    {hasAlert && (
                      <div className="mt-2 rounded-md bg-destructive/10 p-2 text-xs text-destructive flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{accessAlert.message}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {n.linkUrl && (
                        <span className="inline-flex items-center gap-1 text-primary hover:underline">
                          <span>{isVerifying ? "Verifying access..." : "View record"}</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {!n.isRead && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                      onClick={(e) => handleMarkAsRead(n.id, e)}
                      title="Mark as read"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                    onClick={(e) => handleDeleteNotification(n.id, e)}
                    title="Dismiss notification"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
