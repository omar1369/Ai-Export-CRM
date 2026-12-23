"use client";

import * as React from "react";
import Link from "next/link";
import {
  Mail,
  Search,
  Filter,
  Clock,
  Send,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Eye,
  Building,
  User,
  Sparkles,
  Info,
} from "lucide-react";
import { EmailDraftItem, EmailDraftStatus } from "@/lib/services/email-drafts";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

interface EmailDraftsListViewProps {
  initialDrafts: EmailDraftItem[];
  total: number;
  totalPages: number;
  currentPage: number;
}

export function EmailDraftsListView({
  initialDrafts,
  total,
  totalPages,
  currentPage,
}: EmailDraftsListViewProps) {
  const [drafts, setDrafts] = React.useState<EmailDraftItem[]>(initialDrafts);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<EmailDraftStatus | "all">("all");
  const [page, setPage] = React.useState(currentPage);
  const [isLoading, setIsLoading] = React.useState(false);

  const fetchDrafts = React.useCallback(
    async (newSearch: string, newStatus: EmailDraftStatus | "all", newPage: number) => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams();
        if (newSearch) params.set("search", newSearch);
        if (newStatus !== "all") params.set("status", newStatus);
        params.set("page", String(newPage));
        params.set("limit", "25");

        const res = await fetch(`/api/email-drafts?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setDrafts(json.data.drafts);
        }
      } catch (err) {
        console.error("Failed to fetch drafts:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchDrafts(search, statusFilter, 1);
  };

  return (
    <div className="space-y-4">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-text-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search drafts by subject or recipient email..."
              className="pl-9 h-10 text-xs sm:text-sm"
            />
          </div>
          <Button type="submit" variant="secondary" size="default">
            Search
          </Button>
        </form>

        <Link
          href="/app/contacts"
          className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-button bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors shrink-0"
        >
          <Sparkles className="h-4 w-4" />
          Generate From Contact
        </Link>
      </div>

      {/* Manual Tracking Disclaimer Notice */}
      <div className="p-3 rounded-card border border-border bg-surface-muted/20 flex items-start gap-2 text-xs text-text-secondary">
        <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p>
          <strong>Human-Reviewed Sending:</strong> Dex AI never sends emails automatically. Copy drafts or send from your own email client by default, and log sent/reply dates here. Workspaces can optionally enable Gmail sending in Settings → Integrations when configured by an administrator.
        </p>
      </div>

      {/* Status Filter Chips */}
      <div className="flex flex-wrap gap-2 items-center text-xs text-text-secondary">
        <Filter className="h-3.5 w-3.5 text-text-muted mr-1" />
        <span className="font-medium text-[11px] uppercase tracking-wider">Status:</span>
        {(["all", "ready", "draft", "manually_sent", "reply_recorded"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
              fetchDrafts(search, st, 1);
            }}
            className={`px-2.5 py-1 rounded-full text-xs transition-colors ${
              statusFilter === st
                ? "bg-primary text-primary-foreground font-semibold"
                : "bg-surface border border-border text-text-secondary hover:bg-surface-muted"
            }`}
          >
            {st === "all"
              ? "All Drafts"
              : st === "manually_sent"
              ? "Manually Sent"
              : st === "reply_recorded"
              ? "Reply Recorded"
              : st.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Drafts List / Table */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-text-muted">Loading drafts...</div>
      ) : drafts.length === 0 ? (
        <EmptyState
          title="No Email Drafts Found"
          description={
            search || statusFilter !== "all"
              ? "No drafts match your active filter."
              : "No email drafts prepared yet. Navigate to any contact profile to generate fact-grounded follow-up emails."
          }
          icon={<Mail className="h-6 w-6 text-primary" />}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block rounded-card border border-border bg-surface overflow-hidden shadow-sm">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-muted/50 border-b border-border text-text-secondary font-medium uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3 text-start">Subject & Excerpt</th>
                  <th className="py-3 px-3 text-start">Recipient</th>
                  <th className="py-3 px-3 text-start">Status</th>
                  <th className="py-3 px-3 text-start">Version</th>
                  <th className="py-3 px-3 text-start">Last Modified</th>
                  <th className="py-3 px-3 text-end">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {drafts.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-muted/30 transition-colors">
                    <td className="py-3 px-3 font-medium text-text-primary max-w-xs">
                      <Link
                        href={`/app/email-drafts/${d.id}`}
                        className="hover:text-primary transition-colors font-semibold block"
                      >
                        {d.subject}
                      </Link>
                      <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5 font-normal">
                        {d.body}
                      </p>
                    </td>

                    <td className="py-3 px-3 text-text-secondary">
                      <div className="space-y-0.5">
                        <span className="font-medium text-text-primary block">
                          {d.recipientName || "Buyer"}
                        </span>
                        <span className="text-[11px] text-text-muted block">
                          {d.recipientEmail}
                        </span>
                        {d.companyName && (
                          <span className="text-[10px] text-text-muted flex items-center gap-1">
                            <Building className="h-2.5 w-2.5" />
                            {d.companyName}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <DraftStatusBadge status={d.status} />
                    </td>

                    <td className="py-3 px-3 text-text-muted text-[11px]">
                      <span className="px-1.5 py-0.5 rounded bg-surface-muted border border-border font-mono text-[10px]">
                        v{d.version}
                      </span>
                      {d.aiGenerated && (
                        <span className="ml-1 text-[10px] text-primary" title="AI Assisted">
                          AI
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-text-muted text-[11px]">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3 shrink-0" />
                        {new Date(d.updatedAt).toLocaleDateString()}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-end">
                      <Link
                        href={`/app/email-drafts/${d.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline px-2.5 py-1 rounded hover:bg-surface-muted"
                      >
                        <Eye className="h-3 w-3" />
                        Open Editor
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {drafts.map((d) => (
              <Card key={d.id} className="p-3.5 space-y-2 border-border">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <DraftStatusBadge status={d.status} />
                    <Link
                      href={`/app/email-drafts/${d.id}`}
                      className="font-semibold text-xs text-text-primary hover:text-primary mt-1 block"
                    >
                      {d.subject}
                    </Link>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-surface-muted border border-border font-mono text-[10px] text-text-muted shrink-0">
                    v{d.version}
                  </span>
                </div>

                <p className="text-[11px] text-text-muted line-clamp-2">
                  {d.body}
                </p>

                <div className="flex flex-wrap items-center justify-between text-[11px] text-text-secondary pt-1 border-t border-border/50">
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3 text-text-muted" />
                    {d.recipientName || d.recipientEmail}
                  </span>

                  <Link
                    href={`/app/email-drafts/${d.id}`}
                    className="text-primary font-medium hover:underline ml-auto"
                  >
                    Open Editor &rarr;
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-text-secondary">
              <span>
                Showing {drafts.length} of {total} drafts
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    const p = page - 1;
                    setPage(p);
                    fetchDrafts(search, statusFilter, p);
                  }}
                  className="h-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span>
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const p = page + 1;
                    setPage(p);
                    fetchDrafts(search, statusFilter, p);
                  }}
                  className="h-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DraftStatusBadge({ status }: { status: EmailDraftStatus }) {
  if (status === "manually_sent") {
    return (
      <Badge variant="outline" className="text-[10px] font-bold text-primary border-primary/30 flex items-center gap-1">
        <Send className="h-2.5 w-2.5" />
        Manually Sent
      </Badge>
    );
  }
  if (status === "reply_recorded") {
    return (
      <Badge variant="success" className="text-[10px] font-bold flex items-center gap-1">
        <MessageSquare className="h-2.5 w-2.5" />
        Reply Recorded
      </Badge>
    );
  }
  if (status === "ready") {
    return (
      <Badge variant="secondary" className="text-[10px] font-semibold">
        Draft Ready
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-[10px] text-text-muted">
      Draft
    </Badge>
  );
}
