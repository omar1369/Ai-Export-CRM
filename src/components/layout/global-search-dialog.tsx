"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Search, Camera, Users, Kanban, CalendarCheck2, CheckSquare, Mail, Settings, ArrowRight } from "lucide-react";

interface GlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const QUICK_NAVIGATION = [
  { title: "Quick Lead Capture", href: "/app/capture/new", icon: Camera, section: "Actions" },
  { title: "Contacts Directory", href: "/app/contacts", icon: Users, section: "CRM" },
  { title: "Sales Pipeline", href: "/app/pipeline", icon: Kanban, section: "CRM" },
  { title: "Follow-ups Center", href: "/app/follow-ups", icon: CalendarCheck2, section: "Tasks" },
  { title: "Team Tasks", href: "/app/tasks", icon: CheckSquare, section: "Tasks" },
  { title: "Email Drafts", href: "/app/email-drafts", icon: Mail, section: "Communication" },
  { title: "Workspace Settings", href: "/app/settings", icon: Settings, section: "Settings" },
];

export function GlobalSearchDialog({ open, onOpenChange }: GlobalSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  // Keyboard shortcut: Cmd+K / Ctrl+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  const filteredNavigation = React.useMemo(() => {
    if (!query.trim()) return QUICK_NAVIGATION;
    const lower = query.toLowerCase();
    return QUICK_NAVIGATION.filter((item) =>
      item.title.toLowerCase().includes(lower) || item.section.toLowerCase().includes(lower)
    );
  }, [query]);

  const handleSelect = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 overflow-hidden">
        <DialogHeader className="sr-only">
          <DialogTitle>Global Workspace Search</DialogTitle>
          <DialogDescription>Search contacts, deals, or jump to workspace navigation</DialogDescription>
        </DialogHeader>

        {/* Search Input Bar */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 bg-surface">
          <Search className="h-5 w-5 text-text-muted shrink-0" />
          <input
            type="text"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            placeholder="Type a command or search contacts, deals, tasks..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <kbd className="hidden sm:inline-flex h-5 items-center rounded border border-border bg-surface-muted px-1.5 text-[10px] font-mono text-text-muted">
            ESC
          </kbd>
        </div>

        {/* Results Body */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          <div className="px-3 py-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-wider text-start">
            Navigation & Actions
          </div>
          {filteredNavigation.length === 0 ? (
            <div className="p-6 text-center text-xs text-text-muted">
              No matching commands or entities found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredNavigation.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => handleSelect(item.href)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-control text-xs text-text-primary hover:bg-surface-muted transition-colors text-start"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-primary" />
                    <span>{item.title}</span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
