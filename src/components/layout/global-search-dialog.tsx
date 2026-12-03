"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Search,
  Camera,
  Users,
  Kanban,
  CalendarCheck2,
  CheckSquare,
  Mail,
  Settings,
  ArrowRight,
  Building2,
  Loader2,
} from "lucide-react";

interface GlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SearchHit {
  id: string;
  type: "contact" | "company" | "deal" | "task";
  title: string;
  subtitle: string | null;
  href: string;
}

const QUICK_NAVIGATION = [
  { title: "Quick Lead Capture", href: "/app/capture/new", icon: Camera, section: "Actions" },
  { title: "Contacts Directory", href: "/app/contacts", icon: Users, section: "CRM" },
  { title: "Companies Directory", href: "/app/companies", icon: Building2, section: "CRM" },
  { title: "Sales Pipeline", href: "/app/pipeline", icon: Kanban, section: "CRM" },
  { title: "Follow-ups Center", href: "/app/follow-ups", icon: CalendarCheck2, section: "Tasks" },
  { title: "Team Tasks", href: "/app/tasks", icon: CheckSquare, section: "Tasks" },
  { title: "Email Drafts", href: "/app/email-drafts", icon: Mail, section: "Communication" },
  { title: "Workspace Settings", href: "/app/settings", icon: Settings, section: "Settings" },
];

const HIT_ICONS: Record<SearchHit["type"], React.ComponentType<{ className?: string }>> = {
  contact: Users,
  company: Building2,
  deal: Kanban,
  task: CheckSquare,
};

export function GlobalSearchDialog({ open, onOpenChange }: GlobalSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [liveResults, setLiveResults] = React.useState<SearchHit[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);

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

  // Debounced live tenant-scoped workspace search
  React.useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setLiveResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = await res.json();
          setLiveResults(json.data?.results || []);
        } else {
          setLiveResults([]);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLiveResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 220);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, open]);

  const filteredNavigation = React.useMemo(() => {
    if (!query.trim()) return QUICK_NAVIGATION;
    const lower = query.toLowerCase();
    return QUICK_NAVIGATION.filter(
      (item) =>
        item.title.toLowerCase().includes(lower) ||
        item.section.toLowerCase().includes(lower)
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
          <DialogDescription>Search contacts, companies, deals, tasks, or jump to workspace pages</DialogDescription>
        </DialogHeader>

        {/* Search Input Bar */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 bg-surface">
          {isSearching ? (
            <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
          ) : (
            <Search className="h-5 w-5 text-text-muted shrink-0" />
          )}
          <input
            type="text"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            placeholder="Search contacts, companies, deals, tasks, or type a page..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <kbd className="hidden sm:inline-flex h-5 items-center rounded border border-border bg-surface-muted px-1.5 text-[10px] font-mono text-text-muted">
            ESC
          </kbd>
        </div>

        {/* Results Body */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-2">
          {query.trim().length >= 2 && (
            <div className="space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-wider text-start">
                CRM Records
              </div>
              {isSearching && liveResults.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-text-muted">
                  Searching workspace records...
                </div>
              ) : liveResults.length === 0 ? (
                <div className="px-3 py-3 text-center text-xs text-text-muted">
                  No matching CRM records for &ldquo;{query}&rdquo;
                </div>
              ) : (
                liveResults.map((hit) => {
                  const Icon = HIT_ICONS[hit.type];
                  return (
                    <button
                      key={`${hit.type}-${hit.id}`}
                      type="button"
                      onClick={() => handleSelect(hit.href)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-control text-xs text-text-primary hover:bg-surface-muted transition-colors text-start"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 text-primary shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{hit.title}</div>
                          {hit.subtitle && (
                            <div className="text-[11px] text-text-secondary truncate">
                              {hit.subtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-text-muted shrink-0 ms-2" />
                    </button>
                  );
                })
              )}
            </div>
          )}

          <div className="space-y-1">
            <div className="px-3 py-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-wider text-start">
              Navigation & Actions
            </div>
            {filteredNavigation.length === 0 ? (
              <div className="p-4 text-center text-xs text-text-muted">
                No matching navigation shortcuts
              </div>
            ) : (
              filteredNavigation.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleSelect(item.href)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-control text-xs text-text-primary hover:bg-surface-muted transition-colors text-start"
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
