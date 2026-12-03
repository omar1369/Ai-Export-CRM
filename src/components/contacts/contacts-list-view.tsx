"use client";

import * as React from "react";
import Link from "next/link";
import {
  Search,
  Filter,
  User,
  Globe,
  Tag,
  ChevronLeft,
  ChevronRight,
  Plus,
  Eye,
  SlidersHorizontal,
  FileSpreadsheet,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ContactListItem } from "@/lib/services/contacts";
import { Role } from "@/lib/auth/authorization";

interface ContactsListViewProps {
  initialContacts: ContactListItem[];
  total: number;
  totalPages: number;
  currentPage: number;
  currentUserId: string;
  userRole: Role;
}

export function ContactsListView({
  initialContacts,
  total,
  totalPages,
  currentPage,
  currentUserId,
  userRole,
}: ContactsListViewProps) {
  const [contacts, setContacts] = React.useState<ContactListItem[]>(initialContacts);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState("");
  const [page, setPage] = React.useState(currentPage);
  const [isLoading, setIsLoading] = React.useState(false);
  const [showFilters, setShowFilters] = React.useState(false);

  // Fetch filtered contacts
  const fetchContacts = React.useCallback(
    async (newSearch: string, newStatus: string, newSource: string, newPage: number) => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams();
        if (newSearch) params.set("search", newSearch);
        if (newStatus) params.set("status", newStatus);
        if (newSource) params.set("leadSource", newSource);
        params.set("page", String(newPage));
        params.set("limit", "25");

        const res = await fetch(`/api/contacts?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setContacts(json.data.contacts);
        }
      } catch (err) {
        console.error("Failed to load contacts:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchContacts(search, statusFilter, sourceFilter, 1);
  };

  const handleStatusChange = (val: string) => {
    setStatusFilter(val);
    setPage(1);
    fetchContacts(search, val, sourceFilter, 1);
  };

  const handleSourceChange = (val: string) => {
    setSourceFilter(val);
    setPage(1);
    fetchContacts(search, statusFilter, val, 1);
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setSourceFilter("");
    setPage(1);
    fetchContacts("", "", "", 1);
  };

  const statusVariant = (status: string) => {
    switch (status) {
      case "active":
        return "success";
      case "qualifying":
        return "info";
      case "contacted":
        return "secondary";
      case "new":
        return "warning";
      default:
        return "outline";
    }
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
              placeholder="Search by name, company, email, phone..."
              className="pl-9 h-10 text-xs sm:text-sm"
            />
          </div>
          <Button type="submit" variant="secondary" size="default">
            Search
          </Button>
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => setShowFilters(!showFilters)}
            className="sm:hidden"
            aria-label="Toggle filters"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </form>

        <div className="flex items-center gap-2">
          <Link
            href="/app/imports"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-button text-sm font-medium transition-colors duration-fast border border-border bg-surface text-text-primary hover:bg-surface-muted h-10 px-3.5 py-2 select-none"
          >
            <FileSpreadsheet className="h-4 w-4 mr-1.5 text-primary" />
            Import CSV
          </Link>
          <Link
            href="/app/capture/new"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-button text-sm font-medium transition-colors duration-fast bg-primary text-primary-foreground hover:bg-primary-hover h-10 px-4 py-2 select-none"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Quick Capture
          </Link>
        </div>
      </div>

      {/* Filter Row (Collapsible on mobile, visible on desktop) */}
      <div
        className={`flex-wrap items-center gap-3 p-3 rounded-control border border-border bg-surface text-xs ${
          showFilters ? "flex" : "hidden sm:flex"
        }`}
      >
        <span className="font-semibold text-text-secondary flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-text-muted" />
          Filters:
        </span>

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => handleStatusChange(e.target.value)}
          className="h-8 rounded-control border border-border bg-surface px-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="qualifying">Qualifying</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        {/* Lead Source Filter */}
        <select
          value={sourceFilter}
          onChange={(e) => handleSourceChange(e.target.value)}
          className="h-8 rounded-control border border-border bg-surface px-2.5 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All Lead Sources</option>
          <option value="exhibition">Exhibition</option>
          <option value="referral">Referral</option>
          <option value="outbound">Outbound</option>
          <option value="direct_meeting">Direct Meeting</option>
          <option value="website">Website</option>
        </select>

        {(search || statusFilter || sourceFilter) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetFilters}
            className="text-xs text-text-muted hover:text-danger ml-auto"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-text-muted">
          Loading contacts directory...
        </div>
      ) : contacts.length === 0 ? (
        <EmptyState
          title="No Contacts Found"
          description={
            search || statusFilter || sourceFilter
              ? "No contacts match your active search or filter criteria."
              : "No contacts recorded in your organization workspace yet."
          }
          icon={<User className="h-6 w-6 text-primary" />}
          action={
            search || statusFilter || sourceFilter ? (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Link
                href="/app/capture/new"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-button text-xs font-medium transition-colors duration-fast bg-primary text-primary-foreground hover:bg-primary-hover h-8 px-3 select-none"
              >
                Quick Capture First Lead
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block rounded-card border border-border bg-surface overflow-hidden shadow-sm">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-muted/50 border-b border-border text-text-secondary font-medium uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4 text-start">Contact Name</th>
                  <th className="py-3 px-4 text-start">Company</th>
                  <th className="py-3 px-4 text-start">Country</th>
                  <th className="py-3 px-4 text-start">Lead Source</th>
                  <th className="py-3 px-4 text-start">Status</th>
                  <th className="py-3 px-4 text-start">Access (Option B)</th>
                  <th className="py-3 px-4 text-end">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {contacts.map((c) => {
                  const isAssignedToUser = c.assignedTo === currentUserId;
                  const canEdit =
                    userRole === "admin" || userRole === "manager" || isAssignedToUser;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-surface-muted/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <Link
                          href={`/app/contacts/${c.id}`}
                          className="font-semibold text-text-primary hover:text-primary transition-colors flex items-center gap-1.5"
                        >
                          {c.fullName}
                        </Link>
                        {c.jobTitle && (
                          <span className="text-[11px] text-text-muted block">
                            {c.jobTitle}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {c.companyName ? (
                          <span className="font-medium text-text-primary">
                            {c.companyName}
                          </span>
                        ) : (
                          <span className="text-text-muted italic">No Company</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {c.countryCode ? (
                          <Badge variant="outline" className="text-[10px]">
                            {c.countryCode}
                          </Badge>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="capitalize text-text-secondary">
                          {c.leadSource}
                        </span>
                        {c.exhibitionName && (
                          <span className="text-[10px] text-text-muted block truncate max-w-[140px]">
                            {c.exhibitionName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        <Badge variant={statusVariant(c.status) as any} className="capitalize text-[10px]">
                          {c.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        {canEdit ? (
                          <span className="text-[10px] text-success font-medium flex items-center gap-1">
                            Editable
                          </span>
                        ) : (
                          <span className="text-[10px] text-text-muted font-medium flex items-center gap-1">
                            Read Only
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-end">
                        <Link
                          href={`/app/contacts/${c.id}`}
                          className="inline-flex items-center justify-center rounded-button text-xs font-medium text-text-primary hover:bg-surface-muted h-7 px-2"
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {contacts.map((c) => (
              <Card key={c.id} className="p-3">
                <CardContent className="p-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/app/contacts/${c.id}`}
                        className="font-bold text-sm text-text-primary hover:text-primary transition-colors"
                      >
                        {c.fullName}
                      </Link>
                      <p className="text-xs text-text-muted">
                        {c.jobTitle ? `${c.jobTitle} • ` : ""}
                        {c.companyName || "No Company"}
                      </p>
                    </div>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <Badge variant={statusVariant(c.status) as any} className="capitalize text-[10px]">
                      {c.status}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-secondary pt-1 border-t border-border">
                    {c.countryCode && (
                      <span className="flex items-center gap-1">
                        <Globe className="h-3 w-3 text-text-muted" />
                        {c.countryCode}
                      </span>
                    )}
                    {c.leadSource && (
                      <span className="flex items-center gap-1 capitalize">
                        <Tag className="h-3 w-3 text-text-muted" />
                        {c.leadSource}
                      </span>
                    )}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Link
                      href={`/app/contacts/${c.id}`}
                      className="inline-flex items-center justify-center rounded-button border border-border bg-surface text-text-primary hover:bg-surface-muted h-7 text-xs w-full font-medium"
                    >
                      View Profile & History
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-text-secondary pt-2">
              <p>
                Showing {contacts.length} of {total} contacts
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
                    fetchContacts(search, statusFilter, sourceFilter, p);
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
                    fetchContacts(search, statusFilter, sourceFilter, p);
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
