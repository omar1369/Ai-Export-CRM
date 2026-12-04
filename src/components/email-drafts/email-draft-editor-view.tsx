"use client";

import * as React from "react";
import Link from "next/link";
import {
  Mail,
  Copy,
  ExternalLink,
  Save,
  Send,
  MessageSquare,
  MessageCircle,
  AlertTriangle,
  Check,
  ChevronLeft,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { DraftChannel, EmailDraftDetail, EmailDraftStatus } from "@/lib/services/email-drafts";
import { Role } from "@/lib/auth/authorization";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface EmailDraftEditorViewProps {
  draft: EmailDraftDetail;
  currentUserId: string;
  currentUserRole: Role;
  connectedGmailEmail?: string | null;
}

export function EmailDraftEditorView({
  draft: initialDraft,
  currentUserId,
  currentUserRole,
  connectedGmailEmail = null,
}: EmailDraftEditorViewProps) {
  const [draft, setDraft] = React.useState<EmailDraftDetail>(initialDraft);

  // Editable fields
  const [activeChannel, setActiveChannel] = React.useState<DraftChannel>(draft.channel || "email");
  const [subject, setSubject] = React.useState(draft.subject);
  const [body, setBody] = React.useState(draft.body);
  const [recipientEmail, setRecipientEmail] = React.useState(draft.recipientEmail);
  const [recipientName, setRecipientName] = React.useState(draft.recipientName || "");
  const [recipientPhone, setRecipientPhone] = React.useState(draft.recipientPhone || "");
  const [whatsappBody, setWhatsappBody] = React.useState(
    draft.whatsappBody ||
      `Hello ${draft.recipientName || "there"},\n\nFollowing up regarding our recent discussion:\n\n${draft.body}`
  );
  const [isCopyingWhatsApp, setIsCopyingWhatsApp] = React.useState(false);

  // Status and feedback
  const [isSaving, setIsSaving] = React.useState(false);
  const [isCopying, setIsCopying] = React.useState(false);
  const [feedbackMsg, setFeedbackMsg] = React.useState<{ type: "success" | "danger"; text: string } | null>(null);

  // Manual actions modals
  const [showSentDialog, setShowSentDialog] = React.useState(false);
  const [sentNotes, setSentNotes] = React.useState("");
  const [showReplyDialog, setShowReplyDialog] = React.useState(false);
  const [replyNotes, setReplyNotes] = React.useState("");
  const [isSendingGmail, setIsSendingGmail] = React.useState(false);

  const handleSendViaConnectedGmail = async () => {
    setIsSendingGmail(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch("/api/integrations/email/send-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft_id: draft.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedbackMsg({
          type: "danger",
          text: json.error || "Failed to send via connected Gmail",
        });
        return;
      }
      setDraft((prev) => ({
        ...prev,
        status: "manually_sent",
        sentAt: new Date().toISOString(),
      }));
      setFeedbackMsg({
        type: "success",
        text: `Sent via ${connectedGmailEmail} (Message ID: ${json.data.externalMessageId}).`,
      });
    } catch {
      setFeedbackMsg({ type: "danger", text: "Network error sending email" });
    } finally {
      setIsSendingGmail(false);
    }
  };

  const isManagerOrAdmin = currentUserRole === "admin" || currentUserRole === "manager";
  const isOwner = draft.ownerUserId === currentUserId || draft.createdBy === currentUserId;
  const canEdit = isManagerOrAdmin || isOwner;

  // Detect unresolved bracketed placeholders like [Attach Quotation PDF]
  const detectedPlaceholders = React.useMemo(() => {
    const sourceText = activeChannel === "whatsapp" ? whatsappBody : body;
    const matches = sourceText.match(/\[[^\]]+\]/g);
    return matches ? Array.from(new Set(matches)) : [];
  }, [activeChannel, body, whatsappBody]);

  const handleCopyClipboard = async () => {
    try {
      const fullText =
        activeChannel === "whatsapp"
          ? whatsappBody
          : `Subject: ${subject}\nTo: ${recipientEmail}\n\n${body}`;
      await navigator.clipboard.writeText(fullText);
      if (activeChannel === "whatsapp") {
        setIsCopyingWhatsApp(true);
        await fetch(`/api/email-drafts/${draft.id}/whatsapp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "whatsapp_copied" }),
        }).catch(() => null);
        setFeedbackMsg({
          type: "success",
          text: "Approved WhatsApp message copied to clipboard and logged!",
        });
        setTimeout(() => setIsCopyingWhatsApp(false), 2500);
      } else {
        setIsCopying(true);
        setFeedbackMsg({ type: "success", text: "Email subject and body copied to clipboard!" });
        setTimeout(() => setIsCopying(false), 2500);
      }
    } catch {
      setFeedbackMsg({ type: "danger", text: "Failed to copy to clipboard." });
    }
  };

  const handleOpenWhatsApp = async () => {
    const digits = recipientPhone.replace(/[^\d]/g, "");
    const encodedText = encodeURIComponent(whatsappBody);
    const waUrl = digits
      ? `https://wa.me/${digits}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;

    await fetch(`/api/email-drafts/${draft.id}/whatsapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "whatsapp_opened" }),
    }).catch(() => null);

    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleOpenEmailClient = () => {
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(body);
    const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodedSubject}&body=${encodedBody}`;
    window.open(mailtoUrl, "_blank");
  };

  const handleSaveVersion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setIsSaving(true);
      setFeedbackMsg(null);

      const res = await fetch(`/api/email-drafts/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: activeChannel,
          subject: subject.trim(),
          body: body,
          whatsapp_body: whatsappBody,
          recipient_email: recipientEmail.trim() || null,
          recipient_name: recipientName.trim() || null,
          recipient_phone: recipientPhone.trim() || null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to save draft");
      }

      const json = await res.json();
      setDraft(json.data.draft);
      setFeedbackMsg({
        type: "success",
        text: `Saved successfully as Version ${json.data.draft.version}!`,
      });
    } catch (err: unknown) {
      setFeedbackMsg({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to save draft",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkSent = async () => {
    try {
      setIsSaving(true);
      setFeedbackMsg(null);

      const res = await fetch(`/api/email-drafts/${draft.id}/mark-sent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: sentNotes.trim() || undefined }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to mark as sent");
      }

      const json = await res.json();
      setDraft(json.data.draft);
      setShowSentDialog(false);
      setFeedbackMsg({
        type: "success",
        text: "Manually marked as sent! Moved to Follow-ups awaiting response.",
      });
    } catch (err: unknown) {
      setFeedbackMsg({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to mark as sent",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRecordReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyNotes.trim()) return;

    try {
      setIsSaving(true);
      setFeedbackMsg(null);

      const res = await fetch(`/api/email-drafts/${draft.id}/record-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply_notes: replyNotes.trim() }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to record reply");
      }

      const json = await res.json();
      setDraft(json.data.draft);
      setShowReplyDialog(false);
      setFeedbackMsg({
        type: "success",
        text: "Buyer reply recorded successfully!",
      });
    } catch (err: unknown) {
      setFeedbackMsg({
        type: "danger",
        text: err instanceof Error ? err.message : "Failed to record reply",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevertVersion = (vSubject: string, vBody: string) => {
    setSubject(vSubject);
    setBody(vBody);
    setFeedbackMsg({
      type: "success",
      text: "Content restored from historical version. Click 'Save New Version' to commit.",
    });
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Link
          href="/app/email-drafts"
          className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Email Drafts
        </Link>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyClipboard}
            className="text-xs"
          >
            {isCopying || isCopyingWhatsApp ? (
              <>
                <Check className="h-3.5 w-3.5 mr-1 text-success" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 mr-1" />
                {activeChannel === "whatsapp" ? "Approve & Copy Text" : "Copy Text"}
              </>
            )}
          </Button>

          {activeChannel === "whatsapp" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenWhatsApp}
              className="text-xs"
            >
              <MessageCircle className="h-3.5 w-3.5 mr-1 text-success" />
              Open in WhatsApp (wa.me)
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenEmailClient}
              className="text-xs"
            >
              <ExternalLink className="h-3.5 w-3.5 mr-1" />
              Open in Email App
            </Button>
          )}

          {canEdit && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSaving}
              onClick={() => handleSaveVersion()}
              className="text-xs font-semibold"
            >
              <Save className="h-3.5 w-3.5 mr-1" />
              Save Version
            </Button>
          )}

          {canEdit &&
            connectedGmailEmail &&
            activeChannel !== "whatsapp" &&
            draft.status !== "manually_sent" &&
            draft.status !== "reply_recorded" && (
              <Button
                type="button"
                size="sm"
                disabled={isSendingGmail}
                onClick={handleSendViaConnectedGmail}
                className="bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
              >
                <Send className="h-3.5 w-3.5 mr-1" />
                {isSendingGmail ? "Sending Gmail..." : "Send via Gmail"}
              </Button>
            )}

          {canEdit && draft.status !== "manually_sent" && draft.status !== "reply_recorded" && (
            <Button
              type="button"
              size="sm"
              onClick={() => setShowSentDialog(true)}
              className="bg-primary text-primary-foreground text-xs font-semibold"
            >
              <Send className="h-3.5 w-3.5 mr-1" />
              Mark as Sent
            </Button>
          )}

          {canEdit && draft.status === "manually_sent" && (
            <Button
              type="button"
              size="sm"
              onClick={() => setShowReplyDialog(true)}
              className="bg-success text-success-foreground text-xs font-semibold"
            >
              <MessageSquare className="h-3.5 w-3.5 mr-1" />
              Record Reply
            </Button>
          )}
        </div>
      </div>

      {feedbackMsg && (
        <Alert variant={feedbackMsg.type === "success" ? "success" : "danger"}>
          <p className="text-xs">{feedbackMsg.text}</p>
        </Alert>
      )}

      {/* Manual Send Modal */}
      {showSentDialog && (
        <Card className="p-4 border-primary/50 bg-surface shadow-lg space-y-3">
          <h4 className="text-xs font-bold text-text-primary flex items-center gap-1.5">
            <Send className="h-4 w-4 text-primary" />
            Confirm Manual Email Send
          </h4>
          <p className="text-xs text-text-secondary">
            Have you transmitted this message to the buyer through your external email client (e.g. Outlook, Gmail, or corporate webmail)? This logs an explicit manual timestamp and moves the lead to follow-up waiting.
          </p>
          <Input
            value={sentNotes}
            onChange={(e) => setSentNotes(e.target.value)}
            placeholder="Optional notes (e.g. Sent via corporate Outlook with product PDF attached)..."
            className="text-xs"
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowSentDialog(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={handleMarkSent}
              className="bg-primary text-primary-foreground font-semibold text-xs"
            >
              {isSaving ? "Saving..." : "Confirm & Mark Sent"}
            </Button>
          </div>
        </Card>
      )}

      {/* Manual Reply Modal */}
      {showReplyDialog && (
        <Card className="p-4 border-success/50 bg-surface shadow-lg space-y-3">
          <h4 className="text-xs font-bold text-text-primary flex items-center gap-1.5">
            <MessageSquare className="h-4 w-4 text-success" />
            Record Buyer Reply
          </h4>
          <p className="text-xs text-text-secondary">
            Enter the details of the response received from the client.
          </p>
          <form onSubmit={handleRecordReply} className="space-y-3">
            <Textarea
              value={replyNotes}
              onChange={(e) => setReplyNotes(e.target.value)}
              placeholder="e.g. Buyer accepted FOB price and requested 2 master cartons of 500g spaghetti as test sample..."
              rows={3}
              required
              className="text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowReplyDialog(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-success text-success-foreground font-semibold text-xs"
              >
                {isSaving ? "Saving..." : "Commit Reply"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Anti-Hallucination Placeholders Warning */}
      {detectedPlaceholders.length > 0 && (
        <div className="p-3.5 rounded-card border border-warning/40 bg-warning/5 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-text-primary">
              Employee Verification Required Before Sending ({detectedPlaceholders.length} Placeholders Detected)
            </p>
            <p className="text-text-secondary text-[11px]">
              The AI does not invent prices, shipment lead times, or commercial quotations. Please replace the following placeholders in the body text with approved commercial facts:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {detectedPlaceholders.map((ph, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded bg-warning/20 border border-warning/30 font-mono text-[10px] text-text-primary font-bold"
                >
                  {ph}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Editor & Metadata Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Editor (2 columns on lg) */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5 space-y-4 border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                {activeChannel === "whatsapp" ? (
                  <MessageCircle className="h-4 w-4 text-success" />
                ) : (
                  <Mail className="h-4 w-4 text-primary" />
                )}
                <span className="font-bold text-xs uppercase tracking-wider text-text-primary">
                  Draft Editor
                </span>
                <span className="px-2 py-0.5 rounded bg-surface-muted text-text-muted font-mono text-[10px]">
                  Version {draft.version}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-control border border-border bg-surface-muted/40 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setActiveChannel("email")}
                    className={`px-2.5 py-1 rounded-[6px] font-medium transition-colors flex items-center gap-1 ${
                      activeChannel === "email"
                        ? "bg-surface text-text-primary shadow-sm"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    <Mail className="h-3 w-3" />
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveChannel("whatsapp")}
                    className={`px-2.5 py-1 rounded-[6px] font-medium transition-colors flex items-center gap-1 ${
                      activeChannel === "whatsapp"
                        ? "bg-surface text-text-primary shadow-sm"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    <MessageCircle className="h-3 w-3 text-success" />
                    WhatsApp
                  </button>
                </div>
                <DraftStatusBadge status={draft.status} />
              </div>
            </div>

            {activeChannel === "email" ? (
              <>
                {/* Recipient Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">To (Name)</label>
                    <Input
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      disabled={!canEdit}
                      placeholder="Recipient Name"
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">To (Email Address)</label>
                    <Input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      disabled={!canEdit}
                      placeholder="name@company.com"
                      className="text-xs"
                    />
                  </div>
                </div>

                {/* Subject */}
                <div className="text-xs">
                  <label className="block text-text-secondary mb-1 font-medium">Subject Line</label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    disabled={!canEdit}
                    className="text-xs font-medium"
                  />
                </div>

                {/* Body */}
                <div className="text-xs">
                  <label className="block text-text-secondary mb-1 font-medium">Email Body</label>
                  <Textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    disabled={!canEdit}
                    rows={16}
                    className="text-xs font-mono leading-relaxed p-3"
                  />
                </div>
              </>
            ) : (
              <>
                <Alert variant="info">
                  <p className="text-[11px]">
                    <strong>Manual WhatsApp Workflow:</strong> Review placeholders, click{" "}
                    <strong>Approve & Copy Text</strong> or <strong>Open in WhatsApp (wa.me)</strong>. Dex AI never reads your personal WhatsApp chats or auto-sends messages.
                  </p>
                </Alert>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">Recipient Name</label>
                    <Input
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      disabled={!canEdit}
                      placeholder="Recipient Name"
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      WhatsApp Phone Number (International Format)
                    </label>
                    <Input
                      type="tel"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      disabled={!canEdit}
                      placeholder="+971 50 123 4567"
                      className="text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-text-secondary font-medium">WhatsApp Message Text</label>
                    <span className="text-[10px] text-text-muted tabular-nums">
                      {whatsappBody.length} chars
                    </span>
                  </div>
                  <Textarea
                    value={whatsappBody}
                    onChange={(e) => setWhatsappBody(e.target.value)}
                    disabled={!canEdit}
                    rows={14}
                    className="text-xs font-mono leading-relaxed p-3"
                  />
                </div>
              </>
            )}

            {canEdit && (
              <div className="flex justify-between items-center pt-2">
                <span className="text-[11px] text-text-muted">
                  Clicking Save creates an immutable version snapshot in the audit log.
                </span>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => handleSaveVersion()}
                  className="bg-primary text-primary-foreground font-semibold text-xs"
                >
                  {isSaving ? "Saving..." : "Save New Version"}
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar Dossier & Version History (1 column on lg) */}
        <div className="space-y-4">
          {/* Metadata Dossier */}
          <Card className="p-4 space-y-3 border-border text-xs">
            <h4 className="font-bold text-text-primary uppercase tracking-wider text-[10px] pb-2 border-b border-border">
              Draft Context
            </h4>

            <div className="space-y-2">
              <div>
                <span className="text-text-muted text-[10px] uppercase font-medium block">Associated Contact</span>
                {draft.contactId ? (
                  <Link
                    href={`/app/contacts/${draft.contactId}`}
                    className="font-semibold text-primary hover:underline block mt-0.5"
                  >
                    {draft.contactName || "Contact"}
                    {draft.companyName && ` (${draft.companyName})`}
                  </Link>
                ) : (
                  <span className="text-text-muted italic">Unlinked</span>
                )}
              </div>

              <div>
                <span className="text-text-muted text-[10px] uppercase font-medium block">Origin</span>
                <span className="font-medium text-text-secondary flex items-center gap-1 mt-0.5">
                  {draft.aiGenerated ? (
                    <>
                      <Sparkles className="h-3 w-3 text-primary" />
                      Generated via AI from CRM Facts
                    </>
                  ) : (
                    "Manual Template"
                  )}
                </span>
              </div>

              {draft.manuallySentAt && (
                <div>
                  <span className="text-text-muted text-[10px] uppercase font-medium block">Sent Date (Manual)</span>
                  <span className="font-medium text-text-secondary block mt-0.5">
                    {new Date(draft.manuallySentAt).toLocaleString()}
                  </span>
                </div>
              )}

              {draft.replyRecordedAt && (
                <div className="p-2 rounded bg-success/10 border border-success/30 space-y-1">
                  <span className="text-success text-[10px] uppercase font-bold block">
                    Reply Received
                  </span>
                  <p className="text-text-primary text-[11px]">
                    {draft.replyNotes || "Reply confirmed."}
                  </p>
                  <span className="text-[10px] text-text-muted block">
                    Recorded {new Date(draft.replyRecordedAt).toLocaleDateString()}
                  </span>
                </div>
              )}

              {/* Approved Knowledge Citations */}
              <div className="pt-2 border-t border-border/70">
                <span className="text-text-muted text-[10px] uppercase font-medium flex items-center gap-1 mb-1.5">
                  <BookOpen className="h-3 w-3 text-primary" />
                  Approved Knowledge Cited ({draft.referencedKnowledgeItems?.length || 0})
                </span>
                {draft.referencedKnowledgeItems && draft.referencedKnowledgeItems.length > 0 ? (
                  <div className="space-y-1">
                    {draft.referencedKnowledgeItems.map((k) => (
                      <Link
                        key={`${k.id}-${k.version}`}
                        href="/app/knowledge"
                        className="block rounded border border-border/70 bg-surface-subtle px-2 py-1.5 hover:border-primary/40 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-[11px] text-text-primary truncate">
                            {k.title}
                          </span>
                          <Badge variant="outline" className="text-[9px] font-mono shrink-0">
                            v{k.version}
                          </Badge>
                        </div>
                        <span className="text-[10px] text-text-muted">{k.category}</span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-text-muted italic">
                    Grounded in CRM meeting facts only (no published buyer-safe knowledge linked).
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Versions and Audit History */}
          <Card className="p-4 border-border text-xs">
            <Tabs defaultValue="versions" className="space-y-3">
              <TabsList className="w-full bg-surface-muted/50 p-1 border border-border">
                <TabsTrigger value="versions" className="flex-1 text-xs">
                  Versions ({draft.versions.length})
                </TabsTrigger>
                <TabsTrigger value="history" className="flex-1 text-xs">
                  Activity ({draft.activityEvents.length})
                </TabsTrigger>
              </TabsList>

              {/* Version History Tab */}
              <TabsContent value="versions" className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {draft.versions.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 rounded border border-border/70 bg-surface hover:bg-surface-muted/40 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[11px] text-text-primary">
                        Version {v.versionNumber}
                      </span>
                      <span className="text-[10px] text-text-muted">
                        {new Date(v.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-text-secondary font-medium line-clamp-1">
                      {v.subject}
                    </p>
                    {canEdit && v.versionNumber !== draft.version && (
                      <button
                        type="button"
                        onClick={() => handleRevertVersion(v.subject, v.body)}
                        className="text-[10px] font-semibold text-primary hover:underline pt-0.5 block"
                      >
                        Revert to this version
                      </button>
                    )}
                  </div>
                ))}
              </TabsContent>

              {/* Activity Audit Events Tab */}
              <TabsContent value="history" className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {draft.activityEvents.map((e) => (
                  <div
                    key={e.id}
                    className="p-2 rounded border border-border/50 text-[11px] space-y-0.5"
                  >
                    <div className="flex items-center justify-between text-[10px] text-text-muted">
                      <span className="font-semibold uppercase tracking-wider text-text-primary">
                        {e.eventType.replace(/_/g, " ")}
                      </span>
                      <span>{new Date(e.createdAt).toLocaleDateString()}</span>
                    </div>
                    {e.notes && <p className="text-text-secondary">{e.notes}</p>}
                  </div>
                ))}
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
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
