"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCircle2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NotificationsPopover() {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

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
      </Button>

      {isOpen && (
        <div className="absolute inset-inline-end-0 mt-2 w-80 rounded-card border border-border bg-surface p-3 shadow-subtle z-50 text-start animate-in fade-in-50 zoom-in-95">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-border">
            <span className="text-xs font-semibold text-text-primary">
              Notifications
            </span>
            <span className="text-[11px] text-text-muted">
              0 unread
            </span>
          </div>

          <div className="py-6 text-center space-y-2">
            <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-text-muted">
              <CheckCircle2 className="h-4 w-4 text-success" />
            </div>
            <p className="text-xs font-medium text-text-primary">
              All Caught Up
            </p>
            <p className="text-[11px] text-text-muted max-w-[200px] mx-auto">
              You have no pending alerts or unassigned lead reminders.
            </p>
          </div>

          <div className="pt-2 border-t border-border">
            <Link
              href="/app/notifications"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-center gap-1 text-xs text-primary hover:text-primary-hover font-medium py-1"
            >
              <span>Notification Center</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
