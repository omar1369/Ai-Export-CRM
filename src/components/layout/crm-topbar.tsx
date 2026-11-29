"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Bell, Camera, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";

export function CrmTopbar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-surface px-4 md:px-6">
      {/* Search Trigger */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            // Placeholder trigger for global search dialog in later phase
            alert("Global search shortcut: Pressing Cmd+K will open search overlay.");
          }}
          className="flex h-9 items-center gap-2 rounded-control border border-input bg-surface-muted/50 px-3 text-xs text-text-muted hover:border-border-strong hover:text-text-primary transition-colors duration-fast w-48 sm:w-64 text-start"
          aria-label="Open global search (Press Cmd+K)"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 truncate">Search contacts, deals...</span>
          <kbd className="hidden sm:inline-flex h-4 items-center rounded border border-border bg-surface px-1 text-[10px] font-mono text-text-muted">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Actions & Profile */}
      <div className="flex items-center gap-2.5">
        <ThemeToggle />

        {/* Notifications Icon Button */}
        <Link href="/app/notifications">
          <Button
            variant="ghost"
            size="icon"
            className="relative h-9 w-9 text-text-secondary hover:text-text-primary"
            aria-label="Notifications (1 unread)"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-2 inset-inline-end-2 h-2 w-2 rounded-full bg-danger ring-2 ring-surface" />
          </Button>
        </Link>

        {/* Quick Capture Primary CTA */}
        <Link href="/app/capture/new">
          <Button size="sm" className="hidden sm:flex items-center gap-1.5 font-semibold">
            <Camera className="h-4 w-4" />
            <span>Capture Lead</span>
          </Button>
          <Button size="icon" className="sm:hidden h-9 w-9">
            <Plus className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </header>
  );
}
