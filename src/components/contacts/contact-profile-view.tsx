"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mail,
  Phone,
  Globe,
  Tag,
  Clock,
  Edit2,
  Check,
  Lock,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import { ContactDetail } from "@/lib/services/contacts";
import { Role } from "@/lib/auth/authorization";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Alert } from "@/components/ui/alert";

interface ContactProfileViewProps {
  contact: ContactDetail;
  currentUserId: string;
  userRole: Role;
}

export function ContactProfileView({
  contact: initialContact,
  currentUserId,
  userRole,
}: ContactProfileViewProps) {
  const router = useRouter();
  const [contact, setContact] = React.useState<ContactDetail>(initialContact);
  const [activeTab, setActiveTab] = React.useState("overview");
  const [isEditing, setIsEditing] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isGeneratingEmail, setIsGeneratingEmail] = React.useState(false);
  const [editError, setEditError] = React.useState<string | null>(null);

  // Edit form state
  const [editFullName, setEditFullName] = React.useState(contact.fullName);
  const [editJobTitle, setEditJobTitle] = React.useState(contact.jobTitle || "");
  const [editEmail, setEditEmail] = React.useState(contact.email || "");
  const [editPhone, setEditPhone] = React.useState(contact.phone || "");
  const [editWebsite, setEditWebsite] = React.useState(contact.website || "");
  const [editCity, setEditCity] = React.useState(contact.city || "");
  const [editCountry, setEditCountry] = React.useState(contact.countryCode || "");
  const [editStatus, setEditStatus] = React.useState(contact.status);
  const [editNotes, setEditNotes] = React.useState(contact.notes || "");

  // Option B permission check
  const isAssignedToUser = contact.assignedTo === currentUserId;
  const canEdit =
    userRole === "admin" || userRole === "manager" || isAssignedToUser;

  const handleGenerateDraft = async (channel: "email" | "whatsapp" = "email") => {
    try {
      setIsGeneratingEmail(true);
      const res = await fetch("/api/ai/email-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact_id: contact.id,
          interaction_id: contact.interactions[0]?.id || null,
          channel,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        router.push(`/app/email-drafts/${json.data.draft.id}`);
      }
    } catch (err) {
      console.error("Failed to generate follow-up draft:", err);
    } finally {
      setIsGeneratingEmail(false);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setEditError(null);

      const res = await fetch(`/api/contacts/${contact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editFullName,
          job_title: editJobTitle || null,
          email: editEmail || null,
          phone: editPhone || null,
          website: editWebsite || null,
          city: editCity || null,
          country_code: editCountry || null,
          status: editStatus,
          notes: editNotes || null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update contact");
      }

      setContact((prev) => ({
        ...prev,
        fullName: editFullName,
        jobTitle: editJobTitle || null,
        email: editEmail || null,
        phone: editPhone || null,
        website: editWebsite || null,
        city: editCity || null,
        countryCode: editCountry || null,
        status: editStatus,
        notes: editNotes || null,
      }));

      setIsEditing(false);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "Error updating contact");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Profile Card */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-pill bg-primary/10 border border-border flex items-center justify-center text-primary font-bold text-xl shrink-0">
              {contact.fullName
                .split(" ")
                .map((n) => n[0])
                .join("")
                .substring(0, 2)
                .toUpperCase()}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-text-primary">
                  {contact.fullName}
                </h1>
                <Badge variant="outline" className="text-xs uppercase tracking-wider">
                  {contact.status}
                </Badge>
                {contact.countryCode && (
                  <Badge variant="secondary" className="text-xs">
                    {contact.countryCode}
                  </Badge>
                )}
              </div>

              <p className="text-xs text-text-muted flex items-center gap-2">
                {contact.jobTitle && <span>{contact.jobTitle}</span>}
                {contact.jobTitle && contact.companyName && <span>•</span>}
                {contact.companyName && contact.externalCompanyId ? (
                  <Link
                    href={`/app/companies/${contact.externalCompanyId}`}
                    className="text-primary hover:underline font-medium"
                  >
                    {contact.companyName}
                  </Link>
                ) : (
                  <span>{contact.companyName}</span>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary pt-1">
                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="flex items-center gap-1 hover:text-primary transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5 text-text-muted" />
                    {contact.email}
                  </a>
                )}
                {contact.phone && (
                  <a
                    href={`tel:${contact.phone}`}
                    className="flex items-center gap-1 hover:text-primary transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5 text-text-muted" />
                    {contact.phone}
                  </a>
                )}
                {contact.city && (
                  <span className="flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-text-muted" />
                    {contact.city}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action / Permission Controls */}
          <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isGeneratingEmail}
              onClick={() => handleGenerateDraft("email")}
              className="text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1 text-primary" />
              {isGeneratingEmail ? "Drafting..." : "Draft Follow-up Email"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isGeneratingEmail}
              onClick={() => handleGenerateDraft("whatsapp")}
              className="text-xs font-semibold"
            >
              <MessageCircle className="h-3.5 w-3.5 mr-1 text-success" />
              WhatsApp Draft
            </Button>
            {canEdit ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(!isEditing)}
              >
                <Edit2 className="h-3.5 w-3.5 mr-1.5" />
                {isEditing ? "Cancel Edit" : "Edit Profile"}
              </Button>
            ) : (
              <Badge variant="outline" className="text-xs text-text-muted flex items-center gap-1 p-2">
                <Lock className="h-3 w-3" />
                Read Only (Assigned to Colleague)
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Edit Form Modal/Drawer (Visible when isEditing) */}
      {isEditing && (
        <Card className="p-6 border-primary/50 bg-surface-muted/10">
          <CardHeader className="p-0 pb-4 border-b border-border mb-4">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Edit2 className="h-4 w-4 text-primary" />
              Edit Contact Information (Option B Authorized)
            </CardTitle>
          </CardHeader>
          <form onSubmit={handleSaveContact} className="space-y-4">
            {editError && (
              <Alert variant="danger">
                <p className="text-xs">{editError}</p>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Full Name *</label>
                <Input
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Job Title</label>
                <Input
                  value={editJobTitle}
                  onChange={(e) => setEditJobTitle(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Work Email</label>
                <Input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Phone / WhatsApp</label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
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
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full h-10 rounded-control border border-input bg-surface px-3 py-2 text-xs"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="qualifying">Qualifying</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-text-secondary mb-1 font-medium">Internal Notes</label>
                <Textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="text-xs min-h-[70px]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="default" size="sm" disabled={isSaving}>
                <Check className="h-4 w-4 mr-1.5" />
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Tabs Navigation */}
      <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-surface border border-border p-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="requirements">
            Requirements ({contact.buyerRequirements.length})
          </TabsTrigger>
          <TabsTrigger value="timeline">
            Meetings & Timeline ({contact.interactions.length})
          </TabsTrigger>
          <TabsTrigger value="tasks">
            Tasks ({contact.tasks.length})
          </TabsTrigger>
          <TabsTrigger value="files">
            Files ({contact.attachments.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: OVERVIEW */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Exhibition & Lead Source
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-text-muted">Lead Source</span>
                  <span className="font-medium capitalize text-text-primary">
                    {contact.leadSource}
                  </span>
                </div>
                {contact.exhibitionName && (
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-text-muted">Exhibition Event</span>
                    <span className="font-medium text-text-primary">
                      {contact.exhibitionName}
                    </span>
                  </div>
                )}
                {contact.exhibitionDate && (
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-text-muted">Event Date</span>
                    <span className="font-medium text-text-primary">
                      {contact.exhibitionDate}
                    </span>
                  </div>
                )}
                {contact.exhibitionLocation && (
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-text-muted">Location</span>
                    <span className="font-medium text-text-primary">
                      {contact.exhibitionLocation}
                    </span>
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Record Audit Timestamps
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-text-muted">Created At</span>
                  <span className="font-medium text-text-primary">
                    {new Date(contact.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-text-muted">Last Updated</span>
                  <span className="font-medium text-text-primary">
                    {new Date(contact.updatedAt).toLocaleString()}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {contact.notes && (
            <Card className="p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Internal Account Notes
              </h3>
              <p className="text-xs text-text-secondary whitespace-pre-wrap">
                {contact.notes}
              </p>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: BUYER REQUIREMENTS */}
        <TabsContent value="requirements" className="mt-4 space-y-4">
          {contact.buyerRequirements.length === 0 ? (
            <Card className="p-8 text-center text-xs text-text-muted">
              No structured buyer requirements recorded yet.
            </Card>
          ) : (
            <div className="space-y-4">
              {contact.buyerRequirements.map((req) => (
                <Card key={req.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
                      <Tag className="h-4 w-4 text-primary" />
                      {req.productName}
                    </h3>
                    {req.privateLabel && (
                      <Badge variant="secondary" className="text-[10px]">
                        OEM Private Label
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {req.specifications && (
                      <div>
                        <span className="text-text-muted block text-[11px]">Specifications</span>
                        <span className="font-medium text-text-primary">{req.specifications}</span>
                      </div>
                    )}
                    {req.packaging && (
                      <div>
                        <span className="text-text-muted block text-[11px]">Packaging Format</span>
                        <span className="font-medium text-text-primary">{req.packaging}</span>
                      </div>
                    )}
                    {req.quantityValue !== null && (
                      <div>
                        <span className="text-text-muted block text-[11px]">Volume Quantity</span>
                        <span className="font-medium text-text-primary">
                          {req.quantityValue} {req.quantityUnit || "units"}
                        </span>
                      </div>
                    )}
                    {req.frequency && (
                      <div>
                        <span className="text-text-muted block text-[11px]">Frequency</span>
                        <span className="font-medium text-text-primary">{req.frequency}</span>
                      </div>
                    )}
                    {req.targetPriceValue !== null && (
                      <div>
                        <span className="text-text-muted block text-[11px]">Target Price Stated</span>
                        <span className="font-medium text-text-primary">
                          {req.targetPriceValue} {req.targetPriceCurrency || "USD"}
                        </span>
                      </div>
                    )}
                  </div>

                  {req.commercialRequest && (
                    <div className="pt-2 border-t border-border text-xs">
                      <span className="text-text-muted block text-[11px]">Commercial Requests</span>
                      <p className="text-text-secondary mt-0.5">{req.commercialRequest}</p>
                    </div>
                  )}

                  {req.missingInformation && (
                    <div className="pt-2 border-t border-border text-xs">
                      <span className="text-warning block text-[11px] font-semibold">
                        Missing Critical Information Flagged
                      </span>
                      <p className="text-text-secondary mt-0.5">{req.missingInformation}</p>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 3: TIMELINE & MEETINGS (Strict Raw Notes vs AI Summary separation) */}
        <TabsContent value="timeline" className="mt-4 space-y-4">
          {contact.interactions.length === 0 ? (
            <Card className="p-8 text-center text-xs text-text-muted">
              No meetings or calls recorded for this contact.
            </Card>
          ) : (
            <div className="space-y-4">
              {contact.interactions.map((interaction) => (
                <Card key={interaction.id} className="p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {interaction.type.replace("_", " ")}
                      </Badge>
                      {interaction.exhibitionName && (
                        <span className="text-xs font-semibold text-text-primary">
                          {interaction.exhibitionName}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-text-muted flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(interaction.occurredAt).toLocaleString()}
                    </span>
                  </div>

                  {/* Strictly Separated Raw Notes */}
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      Original Field Notes (Preserved Raw Evidence)
                    </p>
                    <div className="bg-surface-muted p-3 rounded-control text-xs text-text-secondary whitespace-pre-wrap font-mono">
                      {interaction.originalNotes}
                    </div>
                  </div>

                  {/* AI Summary Block */}
                  {interaction.aiSummary && (
                    <div className="space-y-1 pt-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        AI Executive Summary
                      </p>
                      <p className="text-xs text-text-secondary bg-primary/5 border border-primary/20 p-2.5 rounded-control">
                        {interaction.aiSummary}
                      </p>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 4: TASKS */}
        <TabsContent value="tasks" className="mt-4 space-y-4">
          {contact.tasks.length === 0 ? (
            <Card className="p-8 text-center text-xs text-text-muted">
              No tasks scheduled for this contact.
            </Card>
          ) : (
            <div className="space-y-2">
              {contact.tasks.map((task) => (
                <Card key={task.id} className="p-3 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-text-primary">
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-[11px] text-text-muted">{task.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize text-[10px]">
                      {task.priority}
                    </Badge>
                    <Badge
                      variant={task.status === "completed" ? "success" : "secondary"}
                      className="capitalize text-[10px]"
                    >
                      {task.status}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 5: FILES & CARD ATTACHMENTS */}
        <TabsContent value="files" className="mt-4 space-y-4">
          {contact.attachments.length === 0 ? (
            <Card className="p-8 text-center text-xs text-text-muted">
              No business card photos or file attachments saved.
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {contact.attachments.map((file) => (
                <Card key={file.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary truncate">
                      {file.originalFilename}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {(file.sizeBytes / 1024).toFixed(1)} KB
                    </Badge>
                  </div>
                  <p className="text-[11px] text-text-muted">
                    Uploaded on {new Date(file.createdAt).toLocaleDateString()}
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
