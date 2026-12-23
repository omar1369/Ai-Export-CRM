"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationItem } from "@/lib/services/notifications";

interface BellActionItem {
  id: string;
  title: string;
  subtitle: string;
  statusBadge: string;
  severity: "critical" | "warning" | "info";
  href: string;
}

export function NotificationsPopover() {
  const router = useRouter();
  const [isOpen, setIsOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [actionCount, setActionCount] = React.useState(0);
  const [recentNotifications, setRecentNotifications] = React.useState<NotificationItem[]>([]);
  const [actionItems, setActionItems] = React.useState<BellActionItem[]>([]);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  // Fetch unread count, latest notifications, and live follow-up/oversight queue items
  const fetchRecent = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=4");
      if (res.ok) {
        const json = await res.json();
        if (json.data) {
          setUnreadCount(json.data.unreadCount || 0);
          setActionCount(json.data.actionCount || 0);
          setRecentNotifications(json.data.notifications || []);
          setActionItems(json.data.actionItems || []);
        }
      }
    } catch {
      // Ignore background fetch error
    }
  }, []);

  const totalBadgeCount = unreadCount + actionCount;

  React.useEffect(() => {
    fetchRecent();
    const interval = setInterval(fetchRecent, 30000); // 30s poll
    return () => clearInterval(interval);
  }, [fetchRecent]);

  // Close on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleNotificationClick = async (notification: NotificationItem) => {
    setIsOpen(false);
    // Mark as read
    if (!notification.isRead) {
      fetch(`/api/notifications/${notification.id}`, { method: "PATCH" });
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    if (notification.linkUrl) {
      try {
        const res = await fetch("/api/notifications/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ linkUrl: notification.linkUrl }),
        });
        const json = await res.json();
        if (json.data?.accessible) {
          router.push(json.data.targetUrl);
          return;
        }
      } catch {
        // Fallback to notifications center
      }
      router.push("/app/notifications");
    } else {
      router.push("/app/notifications");
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        variant="ghost"
        size="icon"
        className="relative h-9 w-9 text-text-secondary hover:text-text-primary"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell className="h-4 w-4" />
        {totalBadgeCount > 0 && (
          <span className="absolute top-1.5 end-1.5 flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
          </span>
        )}
      </Button>

      {isOpen && (
        <div className="absolute end-0 mt-2 w-80 rounded-card border border-border bg-surface p-3 shadow-subtle z-50 text-start animate-in fade-in-50 zoom-in-95">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-border">
            <span className="text-xs font-semibold text-text-primary">Notifications</span>
            <span className="text-[11px] text-text-muted">
              {totalBadgeCount} open
            </span>
          </div>

          {recentNotifications.length === 0 && actionItems.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-text-muted">
                <CheckCircle2 className="h-4 w-4 text-success" />
              </div>
              <p className="text-xs font-medium text-text-primary">All Caught Up</p>
              <p className="text-[11px] text-text-muted max-w-[200px] mx-auto">
                You have no open follow-ups, alerts, or unread updates.
              </p>
            </div>
          ) : (
            <div className="space-y-2 py-1 max-h-80 overflow-y-auto">
              {actionItems.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-warning">
                      Needs Attention ({actionCount})
                    </span>
                    <Link
                      href="/app/follow-ups"
                      onClick={() => setIsOpen(false)}
                      className="text-[10px] font-medium text-primary hover:underline"
                    >
                      View queue
                    </Link>
                  </div>
                  {actionItems.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className="block p-2 rounded border border-border/60 bg-surface-subtle hover:bg-surface-muted transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-text-primary">
                          {item.title}
                        </span>
                        <span
                          className={`shrink-0 text-[10px] font-medium ${
                            item.severity === "critical"
                              ? "text-danger"
                              : item.severity === "warning"
                              ? "text-warning"
                              : "text-text-muted"
                          }`}
                        >
                          {item.statusBadge}
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5">
                        {item.subtitle}
                      </p>
                    </Link>
                  ))}
                </div>
              )}

              {recentNotifications.length > 0 && (
                <div className="space-y-1">
                  {actionItems.length > 0 && (
                    <div className="px-1 pt-1 border-t border-border">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                        Recent Updates
                      </span>
                    </div>
                  )}
                  {recentNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleNotificationClick(n)}
                      className={`p-2 rounded cursor-pointer transition-colors hover:bg-surface-muted ${
                        !n.isRead ? "bg-primary/5 font-medium" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-semibold text-text-primary">{n.title}</span>
                        {!n.isRead && <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
                      </div>
                      <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-border">
            <Link
              href="/app/notifications"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-center gap-1 text-xs text-primary hover:text-primary-hover font-medium py-1"
            >
              <span>View All in Notification Center</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
