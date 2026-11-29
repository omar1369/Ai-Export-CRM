"use client";

import * as React from "react";
import Link from "next/link";
import {
  Building,
  Globe,
  Mail,
  Phone,
  User,
  Clock,
  Edit2,
  Check,
} from "lucide-react";
import { CompanyDetail } from "@/lib/services/companies";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert } from "@/components/ui/alert";

interface CompanyProfileViewProps {
  company: CompanyDetail;
}

export function CompanyProfileView({ company: initialCompany }: CompanyProfileViewProps) {
  const [company, setCompany] = React.useState<CompanyDetail>(initialCompany);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [editError, setEditError] = React.useState<string | null>(null);

  // Edit form state
  const [editName, setEditName] = React.useState(company.name);
  const [editWebsite, setEditWebsite] = React.useState(company.website || "");
  const [editCountry, setEditCountry] = React.useState(company.countryCode || "");
  const [editCity, setEditCity] = React.useState(company.city || "");
  const [editIndustry, setEditIndustry] = React.useState(company.industry || "");

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setEditError(null);

      const res = await fetch(`/api/companies/${company.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          website: editWebsite || null,
          country_code: editCountry || null,
          city: editCity || null,
          industry: editIndustry || null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update company");
      }

      setCompany((prev) => ({
        ...prev,
        name: editName,
        website: editWebsite || null,
        countryCode: editCountry || null,
        city: editCity || null,
        industry: editIndustry || null,
      }));

      setIsEditing(false);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "Error updating company");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Company Header Card */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-pill bg-primary/10 border border-border flex items-center justify-center text-primary font-bold text-xl shrink-0">
              <Building className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-text-primary">{company.name}</h1>
                {company.countryCode && (
                  <Badge variant="outline" className="text-xs">
                    {company.countryCode}
                  </Badge>
                )}
                {company.industry && (
                  <Badge variant="secondary" className="text-xs">
                    {company.industry}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary pt-1">
                {company.city && (
                  <span className="flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-text-muted" />
                    {company.city}
                  </span>
                )}
                {company.website && (
                  <a
                    href={company.website.startsWith("http") ? company.website : `https://${company.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {company.website}
                  </a>
                )}
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
          >
            <Edit2 className="h-3.5 w-3.5 mr-1.5" />
            {isEditing ? "Cancel" : "Edit Account"}
          </Button>
        </div>
      </Card>

      {/* Edit Form */}
      {isEditing && (
        <Card className="p-6 border-primary/50 bg-surface-muted/10">
          <form onSubmit={handleSaveCompany} className="space-y-4">
            {editError && (
              <Alert variant="danger">
                <p className="text-xs">{editError}</p>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Company Name *</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Website</label>
                <Input
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Country Code</label>
                <Input
                  maxLength={2}
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value.toUpperCase())}
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">City</label>
                <Input
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-text-secondary mb-1 font-medium">Industry</label>
                <Input
                  value={editIndustry}
                  onChange={(e) => setEditIndustry(e.target.value)}
                  placeholder="e.g. FMCG Food Distribution, Retail Importer"
                  className="text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="default" size="sm" disabled={isSaving}>
                <Check className="h-4 w-4 mr-1.5" />
                {isSaving ? "Saving..." : "Save Company"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Tabs: Linked Contacts & Linked Interactions */}
      <Tabs defaultValue="contacts">
        <TabsList className="bg-surface border border-border p-1">
          <TabsTrigger value="contacts">
            Linked Contacts ({company.contacts.length})
          </TabsTrigger>
          <TabsTrigger value="interactions">
            Meeting History ({company.interactions.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: LINKED CONTACTS */}
        <TabsContent value="contacts" className="mt-4 space-y-3">
          {company.contacts.length === 0 ? (
            <Card className="p-8 text-center text-xs text-text-muted">
              No contacts linked to this company yet.
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {company.contacts.map((c) => (
                <Card key={c.id} className="p-4 hover:border-primary/50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/app/contacts/${c.id}`}
                        className="font-bold text-sm text-text-primary hover:text-primary transition-colors flex items-center gap-1.5"
                      >
                        <User className="h-3.5 w-3.5 text-primary" />
                        {c.fullName}
                      </Link>
                      {c.jobTitle && (
                        <p className="text-xs text-text-muted mt-0.5">{c.jobTitle}</p>
                      )}
                    </div>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {c.status}
                    </Badge>
                  </div>

                  <div className="flex flex-col gap-1 text-xs text-text-secondary pt-2 mt-2 border-t border-border">
                    {c.email && (
                      <span className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3 w-3 text-text-muted" />
                        {c.email}
                      </span>
                    )}
                    {c.phone && (
                      <span className="flex items-center gap-1.5">
                        <Phone className="h-3 w-3 text-text-muted" />
                        {c.phone}
                      </span>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 2: LINKED INTERACTIONS */}
        <TabsContent value="interactions" className="mt-4 space-y-3">
          {company.interactions.length === 0 ? (
            <Card className="p-8 text-center text-xs text-text-muted">
              No interactions recorded for this company.
            </Card>
          ) : (
            <div className="space-y-3">
              {company.interactions.map((i) => (
                <Card key={i.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between border-b border-border pb-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {i.type.replace("_", " ")}
                      </Badge>
                      {i.contactName && (
                        <span className="font-semibold text-text-primary">
                          with {i.contactName}
                        </span>
                      )}
                    </div>
                    <span className="text-text-muted text-[11px] flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(i.occurredAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-xs text-text-secondary whitespace-pre-wrap font-mono bg-surface-muted p-2 rounded-control">
                    {i.originalNotes}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
