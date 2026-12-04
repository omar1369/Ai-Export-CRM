"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileCheck2,
  Lock,
  Mail,
  Plus,
  Send,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type {
  ContactConsentSummary,
  OutreachCampaignDetail,
  OutreachCampaignRecord,
} from "@/lib/services/outreach";
import {
  CONSENT_SOURCES,
  CONSENT_SOURCE_LABELS,
  type ConsentSource,
  type ConsentStatus,
} from "@/lib/validation/outreach";

interface KnowledgeBuyerSafeOption {
  id: string;
  title: string;
  category: string;
}

interface OutreachWorkspaceViewProps {
  initialCampaigns: OutreachCampaignRecord[];
  initialConsents: ContactConsentSummary[];
  buyerSafeKnowledge: KnowledgeBuyerSafeOption[];
}

export function OutreachWorkspaceView({
  initialCampaigns,
  initialConsents,
  buyerSafeKnowledge,
}: OutreachWorkspaceViewProps) {
  const [campaigns, setCampaigns] =
    React.useState<OutreachCampaignRecord[]>(initialCampaigns);
  const [consents, setConsents] =
    React.useState<ContactConsentSummary[]>(initialConsents);
  const [selectedCampaignId, setSelectedCampaignId] = React.useState<string | null>(
    initialCampaigns[0]?.id || null
  );
  const [campaignDetail, setCampaignDetail] =
    React.useState<OutreachCampaignDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = React.useState(false);

  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = React.useState<string | null>(null);
  const [createdDraftId, setCreatedDraftId] = React.useState<string | null>(null);

  // Create campaign form
  const [newName, setNewName] = React.useState("");
  const [newObjective, setNewObjective] = React.useState("");
  const [newCountry, setNewCountry] = React.useState("");
  const [newHsCode, setNewHsCode] = React.useState("");
  const [creatingCampaign, setCreatingCampaign] = React.useState(false);

  // Sequence step builder form
  const [stepOrder, setStepOrder] = React.useState(1);
  const [delayDays, setDelayDays] = React.useState(0);
  const [channel, setChannel] = React.useState<"email" | "whatsapp_draft">("email");
  const [subjectTemplate, setSubjectTemplate] = React.useState(
    "Product catalog & export inquiry for {{company_name}}"
  );
  const [bodyTemplate, setBodyTemplate] = React.useState(
    "Hello {{contact_name}},\n\nFollowing our trade connection, we are sharing updated product specifications for {{company_name}} (HS {{hs_code}}).\n\nPlease let us know if you would like current samples or FOB/CIF pricing."
  );
  const [selectedKnowledgeId, setSelectedKnowledgeId] = React.useState("");
  const [savingStep, setSavingStep] = React.useState(false);

  // Enroll contacts selector
  const [selectedEnrollIds, setSelectedEnrollIds] = React.useState<string[]>([]);
  const [enrolling, setEnrolling] = React.useState(false);
  const [preparingEnrollmentId, setPreparingEnrollmentId] = React.useState<
    string | null
  >(null);

  // Consent Ledger search & update state
  const [consentSearch, setConsentSearch] = React.useState("");
  const [consentDraftStatus, setConsentDraftStatus] = React.useState<
    Record<string, ConsentStatus>
  >({});
  const [consentDraftSource, setConsentDraftSource] = React.useState<
    Record<string, ConsentSource>
  >({});
  const [consentNotes, setConsentNotes] = React.useState<Record<string, string>>({});
  const [savingConsentId, setSavingConsentId] = React.useState<string | null>(null);

  const loadCampaignDetail = React.useCallback(async (id: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/outreach/campaigns/${id}`);
      const json = await res.json();
      if (res.ok && json.data?.campaign) {
        setCampaignDetail(json.data.campaign);
        setStepOrder((json.data.campaign.steps?.length || 0) + 1);
      }
    } catch {
      // keep existing UI intact
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  React.useEffect(() => {
    if (selectedCampaignId) {
      loadCampaignDetail(selectedCampaignId);
    } else {
      setCampaignDetail(null);
    }
  }, [selectedCampaignId, loadCampaignDetail]);

  async function refreshAll() {
    const [cRes, crRes] = await Promise.all([
      fetch("/api/outreach/campaigns"),
      fetch("/api/outreach/consent"),
    ]);
    const cJson = await cRes.json();
    const crJson = await crRes.json();
    if (cRes.ok && cJson.data?.campaigns) setCampaigns(cJson.data.campaigns);
    if (crRes.ok && crJson.data?.consents) setConsents(crJson.data.consents);
    if (selectedCampaignId) await loadCampaignDetail(selectedCampaignId);
  }

  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setCreatingCampaign(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch("/api/outreach/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          objective: newObjective || null,
          targetCountryCode: newCountry || null,
          targetHsCode: newHsCode || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create campaign.");
      const created = json.data.campaign as OutreachCampaignRecord;
      setCampaigns((prev) => [created, ...prev]);
      setSelectedCampaignId(created.id);
      setNewName("");
      setNewObjective("");
      setNewCountry("");
      setNewHsCode("");
      setBannerSuccess(
        `Campaign "${created.name}" created with mandatory explicit consent enforcement.`
      );
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : "Error creating campaign.");
    } finally {
      setCreatingCampaign(false);
    }
  }

  async function handleSaveStep(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCampaignId) return;
    setSavingStep(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(`/api/outreach/campaigns/${selectedCampaignId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_step",
          payload: {
            stepOrder: Number(stepOrder),
            delayDays: Number(delayDays),
            channel,
            subjectTemplate,
            bodyTemplate,
            knowledgeItemId: selectedKnowledgeId || null,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save step.");
      await refreshAll();
      setBannerSuccess(`Saved sequence step #${stepOrder}.`);
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : "Error saving step.");
    } finally {
      setSavingStep(false);
    }
  }

  async function handleEnrollSelected() {
    if (!selectedCampaignId || selectedEnrollIds.length === 0) return;
    setEnrolling(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(`/api/outreach/campaigns/${selectedCampaignId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "enroll",
          payload: { contactIds: selectedEnrollIds },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Enrollment failed.");
      const s = json.data.summary;
      setSelectedEnrollIds([]);
      await refreshAll();
      setBannerSuccess(
        `Processed contacts: ${s.enrolledCount} opted-in enrolled, ${s.blockedNoConsentCount} blocked (no opt-in consent), ${s.pausedUnsubscribedCount} paused (unsubscribed).`
      );
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : "Enrollment failed.");
    } finally {
      setEnrolling(false);
    }
  }

  async function handlePrepareDraft(enrollmentId: string, stepNum: number) {
    if (!selectedCampaignId) return;
    setPreparingEnrollmentId(enrollmentId);
    setBannerError(null);
    setBannerSuccess(null);
    setCreatedDraftId(null);
    try {
      const res = await fetch(`/api/outreach/campaigns/${selectedCampaignId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "prepare_draft",
          payload: { enrollmentId, stepOrder: stepNum },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to prepare outreach draft.");
      setCreatedDraftId(json.data.draftId);
      setBannerSuccess(
        `Human-reviewable outreach draft prepared with embedded one-click /unsubscribe link.`
      );
      await refreshAll();
    } catch (err: unknown) {
      setBannerError(
        err instanceof Error ? err.message : "Consent blocked or draft generation error."
      );
      await refreshAll();
    } finally {
      setPreparingEnrollmentId(null);
    }
  }

  async function handleSaveConsent(contactId: string) {
    const existing = consents.find((c) => c.contactId === contactId);
    const nextStatus = consentDraftStatus[contactId] || existing?.status || "pending";
    const nextSource =
      consentDraftSource[contactId] || existing?.consentSource || "manual_opt_in";
    const notes =
      consentNotes[contactId] !== undefined
        ? consentNotes[contactId]
        : existing?.evidenceNotes || "";

    setSavingConsentId(contactId);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch("/api/outreach/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId,
          status: nextStatus,
          consentSource: nextSource,
          evidenceNotes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save consent record.");
      await refreshAll();
      setBannerSuccess(
        `Updated consent status for ${existing?.fullName || "contact"} to "${nextStatus}".`
      );
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : "Consent update failed.");
    } finally {
      setSavingConsentId(null);
    }
  }

  const filteredConsents = consents.filter((c) => {
    const q = consentSearch.trim().toLowerCase();
    if (!q) return true;
    return `${c.fullName} ${c.email || ""} ${c.companyName || ""} ${c.countryCode || ""}`
      .toLowerCase()
      .includes(q);
  });

  const optedInCount = consents.filter((c) => c.status === "opted_in").length;
  const optedOutCount = consents.filter((c) => c.status === "opted_out").length;
  const pendingCount = consents.filter((c) => c.status === "pending").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consent Outreach Campaigns"
        description="Strict GDPR & anti-spam gated trade sequences. Only opted-in CRM contacts receive reviewable drafts with embedded one-click /unsubscribe links."
        badge={
          <Badge variant="success" className="gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            Consent-Gated
          </Badge>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-text-secondary">Verified Opted-In</p>
              <p className="text-2xl font-bold text-success tabular-nums mt-1">
                {optedInCount}
              </p>
            </div>
            <UserCheck className="h-8 w-8 text-success/40" />
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-text-secondary">
                Pending Consent (Blocked)
              </p>
              <p className="text-2xl font-bold text-warning tabular-nums mt-1">
                {pendingCount}
              </p>
            </div>
            <Lock className="h-8 w-8 text-warning/40" />
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-text-secondary">
                Unsubscribed / Opted Out
              </p>
              <p className="text-2xl font-bold text-danger tabular-nums mt-1">
                {optedOutCount}
              </p>
            </div>
            <UserX className="h-8 w-8 text-danger/40" />
          </CardContent>
        </Card>
      </div>

      {bannerError && (
        <Alert variant="danger">
          <AlertTitle>Action Blocked</AlertTitle>
          <AlertDescription>{bannerError}</AlertDescription>
        </Alert>
      )}

      {bannerSuccess && (
        <Alert variant="success">
          <AlertTitle>Updated</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>{bannerSuccess}</span>
            {createdDraftId && (
              <Link
                href={`/app/email-drafts/${createdDraftId}`}
                className="font-semibold underline text-primary"
              >
                Review & Send Draft →
              </Link>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="campaigns" className="space-y-4">
        <TabsList>
          <TabsTrigger value="campaigns">
            Outreach Sequences ({campaigns.length})
          </TabsTrigger>
          <TabsTrigger value="consent">
            Consent Ledger ({consents.length})
          </TabsTrigger>
        </TabsList>

        {/* CAMPAIGNS TAB */}
        <TabsContent value="campaigns" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left column: Create + List */}
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">New Consent Campaign</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateCampaign} className="space-y-3">
                    <Input
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Campaign name (e.g. Gulfood 2026 Pasta Follow-Up)"
                    />
                    <Input
                      value={newObjective}
                      onChange={(e) => setNewObjective(e.target.value)}
                      placeholder="Objective (optional)"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        maxLength={2}
                        value={newCountry}
                        onChange={(e) => setNewCountry(e.target.value.toUpperCase())}
                        placeholder="ISO Country (DE)"
                      />
                      <Input
                        value={newHsCode}
                        onChange={(e) => setNewHsCode(e.target.value)}
                        placeholder="HS Code (190219)"
                      />
                    </div>
                    <Button
                      type="submit"
                      disabled={creatingCampaign}
                      className="w-full"
                    >
                      <Plus className="h-4 w-4 me-1.5" />
                      {creatingCampaign ? "Creating..." : "Create Sequence"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Campaigns</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {campaigns.length === 0 ? (
                    <p className="text-sm text-text-muted">
                      No campaigns created yet.
                    </p>
                  ) : (
                    campaigns.map((c) => {
                      const active = c.id === selectedCampaignId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCampaignId(c.id)}
                          className={`w-full text-start p-3 rounded-control border transition-colors ${
                            active
                              ? "border-primary bg-primary/5"
                              : "border-border hover:bg-surface-subtle"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-text-primary truncate">
                              {c.name}
                            </span>
                            <Badge variant="secondary">{c.status}</Badge>
                          </div>
                          <div className="flex flex-wrap gap-2 mt-1.5 text-xs text-text-muted tabular-nums">
                            <span>{c.steps.length} steps</span>
                            <span>•</span>
                            <span className="text-success">
                              {c.enrollmentCounts.enrolled} opted-in
                            </span>
                            {c.enrollmentCounts.blockedNoConsent > 0 && (
                              <span className="text-warning">
                                • {c.enrollmentCounts.blockedNoConsent} blocked
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right 2 columns: Sequence Steps + Consent-Gated Enrollments */}
            <div className="lg:col-span-2 space-y-6">
              {!selectedCampaignId || loadingDetail ? (
                <Card>
                  <CardContent className="p-8 text-center text-sm text-text-muted">
                    {loadingDetail
                      ? "Loading campaign details..."
                      : "Select or create a campaign to manage steps and enrollments."}
                  </CardContent>
                </Card>
              ) : campaignDetail ? (
                <>
                  {/* Sequence Steps Card */}
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-lg">
                          {campaignDetail.name}
                        </CardTitle>
                        <p className="text-xs text-text-secondary mt-0.5">
                          Require Explicit Consent:{" "}
                          <strong className="text-success">Always Enforced</strong>
                          {campaignDetail.targetHsCode
                            ? ` • HS ${campaignDetail.targetHsCode}`
                            : ""}
                          {campaignDetail.targetCountryCode
                            ? ` • ${campaignDetail.targetCountryCode}`
                            : ""}
                        </p>
                      </div>
                      <Badge variant="outline">{campaignDetail.status}</Badge>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {campaignDetail.steps.length > 0 && (
                        <div className="space-y-2">
                          {campaignDetail.steps.map((s) => (
                            <div
                              key={s.id}
                              className="p-3 rounded-control border border-border bg-surface-subtle"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-primary uppercase">
                                  Step #{s.stepOrder} • Day +{s.delayDays} •{" "}
                                  {s.channel === "whatsapp_draft"
                                    ? "WhatsApp Draft"
                                    : "Email Draft"}
                                </span>
                                {s.knowledgeItemId && (
                                  <Badge variant="success">
                                    Buyer-Safe Knowledge Linked
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-text-primary mt-1">
                                {s.subjectTemplate}
                              </p>
                              <p className="text-xs text-text-secondary mt-1 whitespace-pre-wrap line-clamp-3">
                                {s.bodyTemplate}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={handleSaveStep}
                        className="p-4 rounded-control border border-dashed border-border space-y-3"
                      >
                        <p className="text-xs font-semibold text-text-secondary uppercase">
                          Add / Update Sequence Step
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <Input
                            type="number"
                            min={1}
                            max={10}
                            value={stepOrder}
                            onChange={(e) => setStepOrder(Number(e.target.value))}
                            placeholder="Step #"
                          />
                          <Input
                            type="number"
                            min={0}
                            max={365}
                            value={delayDays}
                            onChange={(e) => setDelayDays(Number(e.target.value))}
                            placeholder="Delay Days"
                          />
                          <Select
                            value={channel}
                            onChange={(e) =>
                              setChannel(
                                e.target.value as "email" | "whatsapp_draft"
                              )
                            }
                          >
                            <option value="email">Email Draft</option>
                            <option value="whatsapp_draft">WhatsApp Draft</option>
                          </Select>
                          <Select
                            value={selectedKnowledgeId}
                            onChange={(e) => setSelectedKnowledgeId(e.target.value)}
                          >
                            <option value="">No Knowledge attachment</option>
                            {buyerSafeKnowledge.map((k) => (
                              <option key={k.id} value={k.id}>
                                {k.title} ({k.category})
                              </option>
                            ))}
                          </Select>
                        </div>
                        <Input
                          required
                          value={subjectTemplate}
                          onChange={(e) => setSubjectTemplate(e.target.value)}
                          placeholder="Subject template ({{contact_name}}, {{company_name}}, {{hs_code}})"
                        />
                        <Textarea
                          required
                          rows={4}
                          value={bodyTemplate}
                          onChange={(e) => setBodyTemplate(e.target.value)}
                          placeholder="Message template. One-click /unsubscribe link is appended automatically on generation."
                        />
                        <Button type="submit" disabled={savingStep} size="sm">
                          <FileCheck2 className="h-4 w-4 me-1.5" />
                          {savingStep ? "Saving Step..." : "Save Step"}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  {/* Enroll & Consent-Gated Queue Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Enroll Contacts & Prepare Human-Reviewed Drafts
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <Select
                          multiple
                          className="min-h-24 flex-1"
                          value={selectedEnrollIds}
                          onChange={(e) =>
                            setSelectedEnrollIds(
                              Array.from(e.target.selectedOptions).map(
                                (opt) => opt.value
                              )
                            )
                          }
                        >
                          {consents.map((c) => (
                            <option key={c.contactId} value={c.contactId}>
                              [{c.status.toUpperCase()}] {c.fullName}
                              {c.email ? ` (${c.email})` : " (no email)"}
                            </option>
                          ))}
                        </Select>
                        <Button
                          type="button"
                          onClick={handleEnrollSelected}
                          disabled={enrolling || selectedEnrollIds.length === 0}
                        >
                          <Send className="h-4 w-4 me-1.5" />
                          {enrolling ? "Checking Consent..." : "Enroll Selected"}
                        </Button>
                      </div>
                      <p className="text-xs text-text-muted">
                        Contacts without active <code>opted_in</code> consent are
                        automatically quarantined as <strong>blocked</strong> and
                        cannot generate outreach drafts until consent is recorded.
                      </p>

                      {campaignDetail.enrollments.length === 0 ? (
                        <p className="text-sm text-text-muted py-4">
                          No contacts enrolled in this campaign yet.
                        </p>
                      ) : (
                        <div className="divide-y divide-border rounded-control border border-border">
                          {campaignDetail.enrollments.map((en) => {
                            const canDraft =
                              en.status === "enrolled" &&
                              en.liveConsentStatus === "opted_in" &&
                              campaignDetail.steps.length > 0;
                            const stepToRun = Math.min(
                              en.currentStepOrder,
                              Math.max(1, campaignDetail.steps.length)
                            );
                            return (
                              <div
                                key={en.id}
                                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-sm text-text-primary">
                                      {en.contactName}
                                    </span>
                                    <Badge
                                      variant={
                                        en.liveConsentStatus === "opted_in"
                                          ? "success"
                                          : en.liveConsentStatus === "opted_out"
                                            ? "danger"
                                            : "warning"
                                      }
                                    >
                                      Consent: {en.liveConsentStatus}
                                    </Badge>
                                    <Badge variant="outline">{en.status}</Badge>
                                  </div>
                                  <p className="text-xs text-text-secondary">
                                    {en.contactEmail || "Missing email"}
                                    {en.companyName ? ` • ${en.companyName}` : ""}
                                    {en.blockedReason ? ` — ${en.blockedReason}` : ""}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={canDraft ? "default" : "outline"}
                                    disabled={
                                      preparingEnrollmentId === en.id ||
                                      campaignDetail.steps.length === 0
                                    }
                                    onClick={() =>
                                      handlePrepareDraft(en.id, stepToRun)
                                    }
                                  >
                                    <Mail className="h-3.5 w-3.5 me-1.5" />
                                    {preparingEnrollmentId === en.id
                                      ? "Preparing..."
                                      : `Prepare Step #${stepToRun} Draft`}
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              ) : null}
            </div>
          </div>
        </TabsContent>

        {/* CONSENT LEDGER TAB */}
        <TabsContent value="consent" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Contact Opt-In & Audit Consent Ledger
                </CardTitle>
                <p className="text-xs text-text-secondary mt-0.5">
                  Every consent grant or revocation appends an immutable row in{" "}
                  <code>consent_audit_events</code> and assigns a unique public{" "}
                  <code>/unsubscribe/[token]</code> link.
                </p>
              </div>
              <Input
                className="sm:w-64"
                value={consentSearch}
                onChange={(e) => setConsentSearch(e.target.value)}
                placeholder="Filter contacts..."
              />
            </CardHeader>
            <CardContent className="space-y-3">
              {filteredConsents.map((c) => {
                const currentStatus = consentDraftStatus[c.contactId] ?? c.status;
                const currentSource =
                  consentDraftSource[c.contactId] ??
                  c.consentSource ??
                  "exhibition_card";
                const currentNotes =
                  consentNotes[c.contactId] ?? c.evidenceNotes ?? "";

                return (
                  <div
                    key={c.contactId}
                    className="p-3 rounded-control border border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-text-primary">
                          {c.fullName}
                        </span>
                        <Badge
                          variant={
                            c.status === "opted_in"
                              ? "success"
                              : c.status === "opted_out"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {c.status}
                        </Badge>
                        {c.companyName && (
                          <span className="text-xs text-text-muted">
                            {c.companyName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary">
                        {c.email || "No email"}
                        {c.consentedAt
                          ? ` • Opted in ${new Date(c.consentedAt).toLocaleDateString()}`
                          : ""}
                        {c.revokedAt
                          ? ` • Revoked ${new Date(c.revokedAt).toLocaleDateString()}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        aria-label={`Consent status for ${c.fullName}`}
                        value={currentStatus}
                        onChange={(e) =>
                          setConsentDraftStatus((prev) => ({
                            ...prev,
                            [c.contactId]: e.target.value as ConsentStatus,
                          }))
                        }
                        className="w-36"
                      >
                        <option value="opted_in">Opted In</option>
                        <option value="pending">Pending</option>
                        <option value="opted_out">Opted Out</option>
                      </Select>

                      <Select
                        aria-label={`Consent source for ${c.fullName}`}
                        value={currentSource}
                        onChange={(e) =>
                          setConsentDraftSource((prev) => ({
                            ...prev,
                            [c.contactId]: e.target.value as ConsentSource,
                          }))
                        }
                        className="w-52"
                      >
                        {CONSENT_SOURCES.map((src) => (
                          <option key={src} value={src}>
                            {CONSENT_SOURCE_LABELS[src]}
                          </option>
                        ))}
                      </Select>

                      <Input
                        className="w-44"
                        value={currentNotes}
                        onChange={(e) =>
                          setConsentNotes((prev) => ({
                            ...prev,
                            [c.contactId]: e.target.value,
                          }))
                        }
                        placeholder="Consent evidence note..."
                      />

                      <Button
                        type="button"
                        size="sm"
                        disabled={savingConsentId === c.contactId}
                        onClick={() => handleSaveConsent(c.contactId)}
                      >
                        {savingConsentId === c.contactId ? "Saving..." : "Save"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
