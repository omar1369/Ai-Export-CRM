"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building,
  Search,
  Globe,
  Users,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CompanyListItem } from "@/lib/services/companies";

interface CompaniesListViewProps {
  initialCompanies: CompanyListItem[];
  total: number;
  totalPages: number;
  currentPage: number;
}

export function CompaniesListView({
  initialCompanies,
  total,
  totalPages,
  currentPage,
}: CompaniesListViewProps) {
  const [companies, setCompanies] = React.useState<CompanyListItem[]>(initialCompanies);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(currentPage);
  const [isLoading, setIsLoading] = React.useState(false);

  const fetchCompanies = React.useCallback(
    async (newSearch: string, newPage: number) => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams();
        if (newSearch) params.set("search", newSearch);
        params.set("page", String(newPage));
        params.set("limit", "25");

        const res = await fetch(`/api/companies?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setCompanies(json.data.companies);
        }
      } catch (err) {
        console.error("Failed to load companies:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCompanies(search, 1);
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-text-muted absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company name, city, country..."
            className="pl-9 h-10 text-xs sm:text-sm"
          />
        </div>
        <Button type="submit" variant="secondary" size="default">
          Search
        </Button>
      </form>

      {/* Content Area */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-text-muted">
          Loading companies directory...
        </div>
      ) : companies.length === 0 ? (
        <EmptyState
          title="No Companies Found"
          description={
            search
              ? "No buyer companies match your active search term."
              : "No companies recorded in your workspace yet. Capture leads to automatically create buyer accounts."
          }
          icon={<Building className="h-6 w-6 text-primary" />}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block rounded-card border border-border bg-surface overflow-hidden shadow-sm">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-muted/50 border-b border-border text-text-secondary font-medium uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4 text-start">Company Name</th>
                  <th className="py-3 px-4 text-start">Location</th>
                  <th className="py-3 px-4 text-start">Industry</th>
                  <th className="py-3 px-4 text-start">Contacts Count</th>
                  <th className="py-3 px-4 text-start">Created</th>
                  <th className="py-3 px-4 text-end">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {companies.map((comp) => (
                  <tr key={comp.id} className="hover:bg-surface-muted/30 transition-colors">
                    <td className="py-3 px-4">
                      <Link
                        href={`/app/companies/${comp.id}`}
                        className="font-semibold text-text-primary hover:text-primary transition-colors flex items-center gap-1.5"
                      >
                        {comp.name}
                      </Link>
                      {comp.website && (
                        <span className="text-[11px] text-text-muted block truncate max-w-[200px]">
                          {comp.website}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        {comp.countryCode && (
                          <Badge variant="outline" className="text-[10px]">
                            {comp.countryCode}
                          </Badge>
                        )}
                        {comp.city && (
                          <span className="text-text-secondary">{comp.city}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-text-secondary">
                        {comp.industry || "General Trade"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="secondary" className="text-[10px] flex items-center gap-1 w-fit">
                        <Users className="h-3 w-3" />
                        {comp.contactsCount} {comp.contactsCount === 1 ? "contact" : "contacts"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-text-muted">
                      {new Date(comp.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-end">
                      <Link
                        href={`/app/companies/${comp.id}`}
                        className="inline-flex items-center justify-center rounded-button text-xs font-medium text-text-primary hover:bg-surface-muted h-7 px-2"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {companies.map((comp) => (
              <Card key={comp.id} className="p-3">
                <CardContent className="p-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/app/companies/${comp.id}`}
                        className="font-bold text-sm text-text-primary hover:text-primary transition-colors"
                      >
                        {comp.name}
                      </Link>
                      {comp.city && (
                        <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                          <Globe className="h-3 w-3" />
                          {comp.city}
                          {comp.countryCode ? `, ${comp.countryCode}` : ""}
                        </p>
                      )}
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {comp.contactsCount} contacts
                    </Badge>
                  </div>

                  <div className="pt-2 flex justify-end border-t border-border">
                    <Link
                      href={`/app/companies/${comp.id}`}
                      className="inline-flex items-center justify-center rounded-button border border-border bg-surface text-text-primary hover:bg-surface-muted h-7 text-xs w-full font-medium"
                    >
                      View Company Account
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-text-secondary pt-2">
              <p>
                Showing {companies.length} of {total} companies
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
                    fetchCompanies(search, p);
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
                    fetchCompanies(search, p);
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
