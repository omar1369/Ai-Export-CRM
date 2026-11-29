"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileText,
  Clock,
  User,
  Building,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { InteractionListItem } from "@/lib/services/interactions";

interface InteractionsListViewProps {
  initialInteractions: InteractionListItem[];
  total: number;
  totalPages: number;
  currentPage: number;
}

export function InteractionsListView({
  initialInteractions,
  total,
  totalPages,
  currentPage,
}: InteractionsListViewProps) {
  const [interactions, setInteractions] = React.useState<InteractionListItem[]>(initialInteractions);
  const [typeFilter, setTypeFilter] = React.useState("");
  const [page, setPage] = React.useState(currentPage);
  const [isLoading, setIsLoading] = React.useState(false);

  const fetchInteractions = React.useCallback(
    async (newType: string, newPage: number) => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams();
        if (newType) params.set("type", newType);
        params.set("page", String(newPage));
        params.set("limit", "25");

        const res = await fetch(`/api/interactions?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setInteractions(json.data.interactions);
        }
      } catch (err) {
        console.error("Failed to load interactions:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleTypeChange = (val: string) => {
    setTypeFilter(val);
    setPage(1);
    fetchInteractions(val, 1);
  };

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <div className="flex items-center gap-3 p-3 rounded-control border border-border bg-surface text-xs">
        <span className="font-semibold text-text-secondary flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-text-muted" />
          Filter by Type:
        </span>
        <select
          value={typeFilter}
          onChange={(e) => handleTypeChange(e.target.value)}
          className="h-8 rounded-control border border-border bg-surface px-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All Interaction Types</option>
          <option value="exhibition_meeting">Exhibition Meeting</option>
          <option value="direct_meeting">Direct Meeting</option>
          <option value="phone_call">Phone Call</option>
          <option value="email">Email</option>
          <option value="whatsapp">WhatsApp</option>
        </select>

        {typeFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleTypeChange("")}
            className="text-xs text-text-muted hover:text-danger ml-auto"
          >
            Clear Filter
          </Button>
        )}
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-text-muted">
          Loading interaction history...
        </div>
      ) : interactions.length === 0 ? (
        <EmptyState
          title="No Interactions Recorded"
          description={
            typeFilter
              ? "No meetings or interactions match the selected type."
              : "No client meetings recorded yet. Use Quick Capture to record your first exhibition discussion."
          }
          icon={<FileText className="h-6 w-6 text-primary" />}
          action={
            <Link
              href="/app/capture/new"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-button text-xs font-medium transition-colors duration-fast bg-primary text-primary-foreground hover:bg-primary-hover h-8 px-3 select-none"
            >
              Record Exhibition Lead
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {interactions.map((interaction) => (
              <Card key={interaction.id} className="p-4 hover:border-primary/50 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="capitalize text-[10px]">
                      {interaction.type.replace("_", " ")}
                    </Badge>
                    {interaction.contactName && (
                      <Link
                        href={`/app/contacts/${interaction.contactId}`}
                        className="font-bold text-sm text-text-primary hover:text-primary transition-colors flex items-center gap-1"
                      >
                        <User className="h-3.5 w-3.5 text-text-muted" />
                        {interaction.contactName}
                      </Link>
                    )}
                    {interaction.companyName && (
                      <span className="text-xs text-text-muted flex items-center gap-1">
                        • <Building className="h-3 w-3" />
                        {interaction.companyName}
                      </span>
                    )}
                  </div>

                  <span className="text-xs text-text-muted flex items-center gap-1 shrink-0">
                    <Clock className="h-3 w-3" />
                    {new Date(interaction.occurredAt).toLocaleString()}
                  </span>
                </div>

                {/* Raw Notes Snippet */}
                <div className="pt-2 text-xs text-text-secondary">
                  <p className="font-mono bg-surface-muted p-2.5 rounded-control whitespace-pre-wrap max-h-24 overflow-hidden text-ellipsis">
                    {interaction.originalNotes}
                  </p>
                </div>

                <div className="pt-3 flex justify-end">
                  <Link
                    href={`/app/interactions/${interaction.id}`}
                    className="inline-flex items-center justify-center rounded-button text-xs font-medium text-text-primary hover:bg-surface-muted h-7 px-2"
                  >
                    <Eye className="h-3.5 w-3.5 mr-1" />
                    View Full Record & Requirements
                  </Link>
                </div>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-text-secondary pt-2">
              <p>
                Showing {interactions.length} of {total} meetings
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    const p = page - 1;
                    setPage(p);
                    fetchInteractions(typeFilter, p);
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
                    fetchInteractions(typeFilter, p);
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
