"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  Search,
  Upload,
  Camera,
  ArrowRight,
  Mail,
} from "lucide-react";
import { CompanyListItem } from "@/lib/services/companies";
import { ContactListItem } from "@/lib/services/contacts";
import { formatCountryWithFlag } from "@/lib/utils/country";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { useLocale } from "@/components/i18n/locale-provider";

interface BuyersWorkspaceViewProps {
  companies: CompanyListItem[];
  contacts: ContactListItem[];
}

export function BuyersWorkspaceView({
  companies,
  contacts,
}: BuyersWorkspaceViewProps) {
  const { dict } = useLocale();
  const [activeTab, setActiveTab] = React.useState<"companies" | "contacts">("companies");
  const [search, setSearch] = React.useState("");

  const query = search.trim().toLowerCase();

  const filteredCompanies = React.useMemo(
    () =>
      companies.filter((c) => {
        if (!query) return true;
        return (
          c.name.toLowerCase().includes(query) ||
          (c.countryCode || "").toLowerCase().includes(query) ||
          (c.city || "").toLowerCase().includes(query)
        );
      }),
    [companies, query]
  );

  const filteredContacts = React.useMemo(
    () =>
      contacts.filter((c) => {
        if (!query) return true;
        return (
          c.fullName.toLowerCase().includes(query) ||
          (c.companyName || "").toLowerCase().includes(query) ||
          (c.email || "").toLowerCase().includes(query)
        );
      }),
    [contacts, query]
  );

  return (
    <div className="space-y-6">
      {/* Header — One Primary CTA + Secondary Import */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            {dict.buyers.title}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {dict.buyers.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/app/imports">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Upload className="h-4 w-4" />
              {dict.buyers.importCsv}
            </Button>
          </Link>
          <Link href="/app/capture/new">
            <Button size="sm" className="gap-1.5 font-semibold">
              <Camera className="h-4 w-4" />
              {dict.topbar.captureLead}
            </Button>
          </Link>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("companies")}
            className={`inline-flex items-center gap-1.5 rounded-control px-3 py-2 text-xs font-medium border transition-colors ${
              activeTab === "companies"
                ? "bg-primary text-primary-foreground border-primary font-semibold"
                : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            {dict.buyers.companiesTab}
            <span className="text-[10px] opacity-80 tabular-nums">({companies.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("contacts")}
            className={`inline-flex items-center gap-1.5 rounded-control px-3 py-2 text-xs font-medium border transition-colors ${
              activeTab === "contacts"
                ? "bg-primary text-primary-foreground border-primary font-semibold"
                : "bg-surface text-text-secondary border-border hover:bg-surface-muted"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            {dict.buyers.contactsTab}
            <span className="text-[10px] opacity-80 tabular-nums">({contacts.length})</span>
          </button>
        </div>

        <div className="w-full sm:w-64">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === "companies"
                ? dict.buyers.searchCompanies
                : dict.buyers.searchContacts
            }
            startIcon={<Search className="h-4 w-4" />}
          />
        </div>
      </div>

      {/* Companies Table */}
      {activeTab === "companies" && (
        <Card className="overflow-hidden border-border bg-surface">
          {filteredCompanies.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Building2 className="h-6 w-6 text-primary" />}
                title="No buyer companies yet"
                description="Capture a business card or import a CSV buyer list to start tracking accounts."
                action={
                  <Link href="/app/capture/new">
                    <Button size="sm">Capture Lead</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-muted/50 text-text-muted uppercase text-[10px] border-b border-border">
                  <tr>
                    <th className="py-3 px-4 text-start">{dict.buyers.companyCol}</th>
                    <th className="py-3 px-4 text-start">{dict.buyers.countryCol}</th>
                    <th className="py-3 px-4 text-start">{dict.buyers.industryCol}</th>
                    <th className="py-3 px-4 text-end">{dict.buyers.contactsCol}</th>
                    <th className="py-3 px-4 text-end">{dict.buyers.actionCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCompanies.map((co) => (
                    <tr key={co.id} className="hover:bg-surface-subtle/60">
                      <td className="py-3 px-4 font-semibold text-text-primary">
                        <Link
                          href={`/app/companies/${co.id}`}
                          className="hover:text-primary hover:underline"
                        >
                          {co.name}
                        </Link>
                      </td>
                      <td className="py-3 px-4 text-text-secondary">
                        {formatCountryWithFlag(co.countryCode)}
                        {co.city ? ` · ${co.city}` : ""}
                      </td>
                      <td className="py-3 px-4 text-text-muted">
                        {co.industry || "—"}
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums text-text-secondary">
                        {co.contactsCount}
                      </td>
                      <td className="py-3 px-4 text-end">
                        <Link
                          href={`/app/companies/${co.id}`}
                          className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
                        >
                          Open
                          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Contacts Table */}
      {activeTab === "contacts" && (
        <Card className="overflow-hidden border-border bg-surface">
          {filteredContacts.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Users className="h-6 w-6 text-primary" />}
                title="No contacts yet"
                description="Capture a business card or import buyers via CSV to build your directory."
                action={
                  <Link href="/app/capture/new">
                    <Button size="sm">Capture Lead</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-surface-muted/50 text-text-muted uppercase text-[10px] border-b border-border">
                  <tr>
                    <th className="py-3 px-4 text-start">{dict.buyers.contactCol}</th>
                    <th className="py-3 px-4 text-start">{dict.buyers.companyCol}</th>
                    <th className="py-3 px-4 text-start">{dict.buyers.countryCol}</th>
                    <th className="py-3 px-4 text-start">{dict.buyers.statusCol}</th>
                    <th className="py-3 px-4 text-end">{dict.buyers.actionCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredContacts.map((ct) => (
                    <tr key={ct.id} className="hover:bg-surface-subtle/60">
                      <td className="py-3 px-4">
                        <Link
                          href={`/app/contacts/${ct.id}`}
                          className="font-semibold text-text-primary hover:text-primary hover:underline block"
                        >
                          {ct.fullName}
                        </Link>
                        {ct.email && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-text-muted">
                            <Mail className="h-3 w-3" />
                            {ct.email}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-text-secondary">
                        {ct.companyName || "—"}
                      </td>
                      <td className="py-3 px-4 text-text-secondary">
                        {formatCountryWithFlag(ct.countryCode)}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {ct.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-end">
                        <Link
                          href={`/app/contacts/${ct.id}`}
                          className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
                        >
                          Open
                          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
