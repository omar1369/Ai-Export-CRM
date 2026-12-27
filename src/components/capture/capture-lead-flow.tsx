"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Camera,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  Building,
  Mail,
  Phone,
  Globe,
  Tag,
  Clock,
  Sparkles,
  ArrowRight,
  Save,
  Check,
  AlertTriangle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { CaptureLeadProposalV1 } from "@/lib/ai/schemas";
import { VoiceNoteRecorder } from "@/components/capture/voice-note-recorder";

interface DuplicateMatch {
  id: string;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  matchReason: string;
}

export function CaptureLeadFlow({
  defaultFollowupHours = 24,
}: {
  defaultFollowupHours?: number;
} = {}) {
  const defaultSlaDays = Math.max(1, Math.round(defaultFollowupHours / 24));
  // Step navigation: 'capture' -> 'analyzing' -> 'review' -> 'success'
  const [step, setStep] = React.useState<"capture" | "analyzing" | "review" | "success">("capture");

  // Step 1: Input data
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = React.useState<string | null>(null);
  const [attachmentId, setAttachmentId] = React.useState<string | null>(null);
  const [originalNotes, setOriginalNotes] = React.useState<string>("");
  const [exhibitionName, setExhibitionName] = React.useState<string>("Gulfood 2026");
  const [exhibitionDate, setExhibitionDate] = React.useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [exhibitionLocation, setExhibitionLocation] = React.useState<string>("Dubai, UAE");

  // Draft state
  const [draftProposalId, setDraftProposalId] = React.useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = React.useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = React.useState(false);

  // AI & Processing state
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = React.useState<string>("");

  // Review & Editable Fields
  const [contactFullName, setContactFullName] = React.useState<string>("");
  const [contactJobTitle, setContactJobTitle] = React.useState<string>("");
  const [contactEmail, setContactEmail] = React.useState<string>("");
  const [contactPhone, setContactPhone] = React.useState<string>("");
  const [contactCountry, setContactCountry] = React.useState<string>("");
  const [contactCity, setContactCity] = React.useState<string>("");
  const [contactWebsite, setContactWebsite] = React.useState<string>("");
  const [companyName, setCompanyName] = React.useState<string>("");

  // Buyer Requirements state
  const [productName, setProductName] = React.useState<string>("");
  const [specifications, setSpecifications] = React.useState<string>("");
  const [packaging, setPackaging] = React.useState<string>("");
  const [quantityValue, setQuantityValue] = React.useState<string>("");
  const [quantityUnit, setQuantityUnit] = React.useState<string>("");
  const [frequency, setFrequency] = React.useState<string>("");
  const [isPrivateLabel, setIsPrivateLabel] = React.useState<boolean>(false);
  const [targetPriceValue, setTargetPriceValue] = React.useState<string>("");
  const [targetPriceCurrency, setTargetPriceCurrency] = React.useState<string>("USD");
  const [commercialRequests, setCommercialRequests] = React.useState<string[]>([]);
  const [missingInfo, setMissingInfo] = React.useState<string[]>([]);

  // Suggested Actions state
  interface TaskItem {
    id: string;
    title: string;
    description: string;
    dueDays: number;
    priority: "low" | "medium" | "high" | "urgent";
    selected: boolean;
  }
  const [suggestedTasks, setSuggestedTasks] = React.useState<TaskItem[]>([]);

  // Duplicate Check state
  const [duplicateMatches, setDuplicateMatches] = React.useState<DuplicateMatch[]>([]);
  const [contactMode, setContactMode] = React.useState<"create_new" | "link_existing">("create_new");
  const [selectedExistingContactId, setSelectedExistingContactId] = React.useState<string | null>(null);

  // Final Created Record
  const [createdContactId, setCreatedContactId] = React.useState<string | null>(null);
  const [isSubmittingApproval, setIsSubmittingApproval] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);

  // Cleanup object URLs on unmount
  React.useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  // Handle image file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setErrorMessage(null);
  };

  const handleRemoveImage = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(null);
    setImagePreviewUrl(null);
    setAttachmentId(null);
  };

  // 1. Save Draft Checkpoint
  const handleSaveDraft = async () => {
    try {
      setIsSavingDraft(true);
      setErrorMessage(null);

      let currentAttachmentId = attachmentId;

      // Upload image if not already uploaded
      if (imageFile && !currentAttachmentId) {
        const formData = new FormData();
        formData.append("file", imageFile);

        const uploadRes = await fetch("/api/attachments/upload", {
          method: "POST",
          body: formData,
        });

        if (!uploadRes.ok) {
          const errData = await uploadRes.json();
          throw new Error(errData.error || "Failed to upload image");
        }

        const uploadJson = await uploadRes.json();
        currentAttachmentId = uploadJson.data.attachment_id;
        setAttachmentId(currentAttachmentId);
      }

      // Save draft metadata & notes
      const draftRes = await fetch("/api/capture/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draftProposalId || undefined,
          attachment_id: currentAttachmentId,
          original_notes: originalNotes,
          exhibition_name: exhibitionName,
          exhibition_date: exhibitionDate,
          exhibition_location: exhibitionLocation,
        }),
      });

      if (!draftRes.ok) {
        const draftErr = await draftRes.json();
        throw new Error(draftErr.error || "Failed to save draft");
      }

      const draftJson = await draftRes.json();
      setDraftProposalId(draftJson.data.proposal_id);
      setDraftSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Error saving draft");
    } finally {
      setIsSavingDraft(false);
    }
  };

  // 2. Run AI Extraction & Organization
  const handleRunAI = async () => {
    if (!imageFile && (!originalNotes || originalNotes.trim().length === 0)) {
      setErrorMessage("Please capture a business card or enter meeting notes before running AI.");
      return;
    }

    try {
      setStep("analyzing");
      setErrorMessage(null);

      // Step A: Upload image if needed
      let currentAttachmentId = attachmentId;
      if (imageFile && !currentAttachmentId) {
        setProcessingStatus("Validating and uploading business card...");
        const formData = new FormData();
        formData.append("file", imageFile);

        const uploadRes = await fetch("/api/attachments/upload", {
          method: "POST",
          body: formData,
        });

        if (!uploadRes.ok) {
          const errData = await uploadRes.json();
          throw new Error(errData.error || "Failed to upload image");
        }

        const uploadJson = await uploadRes.json();
        currentAttachmentId = uploadJson.data.attachment_id;
        setAttachmentId(currentAttachmentId);
      }

      // Step B: Call AI extraction
      setProcessingStatus("Extracting contact identity and structuring buyer requirements...");
      const aiRes = await fetch("/api/ai/capture-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposal_id: draftProposalId || undefined,
          attachment_id: currentAttachmentId,
          original_notes: originalNotes,
          exhibition_context: {
            name: exhibitionName,
            date: exhibitionDate,
            location: exhibitionLocation,
          },
        }),
      });

      if (!aiRes.ok) {
        const aiErr = await aiRes.json();
        throw new Error(aiErr.error || "AI extraction failed");
      }

      const aiJson = await aiRes.json();
      const proposal: CaptureLeadProposalV1 = aiJson.data.proposal;
      setDraftProposalId(aiJson.data.proposal_id);

      // Populate review state with AI output
      if (proposal.card) {
        setContactFullName(proposal.card.full_name || "");
        setContactJobTitle(proposal.card.job_title || "");
        setContactEmail(proposal.card.email || "");
        setContactPhone(proposal.card.phone_primary || "");
        setContactWebsite(proposal.card.website || "");
        setContactCountry(proposal.card.address?.country_code || "");
        setContactCity(proposal.card.address?.city || "");
        setCompanyName(proposal.card.company_name || "");
      }

      if (proposal.meeting) {
        const reqs = proposal.meeting.buyer_requirements;
        setProductName(reqs.product_name || "Export Commodities");
        setSpecifications(reqs.specifications || "");
        setPackaging(reqs.packaging || "");
        setQuantityValue(reqs.quantity_value !== null ? String(reqs.quantity_value) : "");
        setQuantityUnit(reqs.quantity_unit || "");
        setFrequency(reqs.frequency || "");
        setIsPrivateLabel(Boolean(reqs.private_label));
        setTargetPriceValue(reqs.target_price_value !== null ? String(reqs.target_price_value) : "");
        setTargetPriceCurrency(reqs.target_price_currency || "USD");
        setCommercialRequests(reqs.commercial_requests || []);
        setMissingInfo(reqs.missing_critical_info || []);

        if (proposal.meeting.suggested_next_actions) {
          setSuggestedTasks(
            proposal.meeting.suggested_next_actions.map((t, idx) => ({
              id: `task-${idx}`,
              title: t.title,
              description: t.description || "",
              dueDays:
                t.suggested_due_date_offset_days && t.suggested_due_date_offset_days > 0
                  ? Math.min(t.suggested_due_date_offset_days, defaultSlaDays)
                  : defaultSlaDays,
              priority: t.priority || "medium",
              selected: true, // Selected by default for user review
            }))
          );
        }
      }

      // Step C: Trigger duplicate contact check
      const dupQuery = new URLSearchParams();
      if (proposal.card?.email) dupQuery.set("email", proposal.card.email);
      if (proposal.card?.phone_primary) dupQuery.set("phone", proposal.card.phone_primary);
      if (proposal.card?.full_name) dupQuery.set("fullName", proposal.card.full_name);
      if (proposal.card?.company_name) dupQuery.set("companyName", proposal.card.company_name);

      if (dupQuery.toString()) {
        const dupRes = await fetch(`/api/contacts/check-duplicate?${dupQuery.toString()}`);
        if (dupRes.ok) {
          const dupData = await dupRes.json();
          setDuplicateMatches(dupData.data.matches || []);
        }
      }

      setStep("review");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Encountered an unexpected error while processing with AI"
      );
      setStep("capture"); // Keep raw notes and image safe on capture screen
    }
  };

  // 3. Submit Approval to CRM
  const handleApproveProposal = async () => {
    if (!draftProposalId) {
      setErrorMessage("Missing proposal ID for approval");
      return;
    }
    if (!contactFullName.trim()) {
      setErrorMessage("Contact Full Name is required");
      return;
    }
    if (!companyName.trim()) {
      setErrorMessage("Company Name is required");
      return;
    }

    try {
      setIsSubmittingApproval(true);
      setErrorMessage(null);

      // Build approved tasks array
      const approvedTasks = suggestedTasks
        .filter((t) => t.selected && t.title.trim().length > 0)
        .map((t) => {
          const due = new Date();
          due.setDate(due.getDate() + t.dueDays);
          return {
            title: t.title,
            description: t.description || null,
            due_at: due.toISOString(),
            priority: t.priority,
          };
        });

      const payload = {
        contact_mode: contactMode,
        existing_contact_id:
          contactMode === "link_existing" ? selectedExistingContactId : null,
        contact: {
          full_name: contactFullName.trim(),
          job_title: contactJobTitle || null,
          email: contactEmail || null,
          phone: contactPhone || null,
          website: contactWebsite || null,
          country_code: contactCountry ? contactCountry.slice(0, 2).toUpperCase() : null,
          city: contactCity || null,
          lead_source: "exhibition" as const,
          exhibition_name: exhibitionName || null,
          exhibition_date: exhibitionDate || null,
          exhibition_location: exhibitionLocation || null,
        },
        company: {
          name: companyName.trim(),
          website: contactWebsite || null,
          country_code: contactCountry ? contactCountry.slice(0, 2).toUpperCase() : null,
          city: contactCity || null,
        },
        interaction: {
          type: "exhibition_meeting" as const,
          original_notes: originalNotes,
          ai_summary: productName
            ? `Discussed ${productName}${packaging ? ` (${packaging})` : ""}.`
            : null,
        },
        buyer_requirements: productName
          ? {
              product_name: productName,
              specifications: specifications || null,
              packaging: packaging || null,
              quantity_value: quantityValue ? parseFloat(quantityValue) : null,
              quantity_unit: quantityUnit || null,
              frequency: frequency || null,
              private_label: isPrivateLabel,
              target_price_value: targetPriceValue ? parseFloat(targetPriceValue) : null,
              target_price_currency: targetPriceCurrency || "USD",
              commercial_request:
                commercialRequests.length > 0 ? commercialRequests.join("; ") : null,
              missing_information: missingInfo.length > 0 ? missingInfo.join("; ") : null,
            }
          : undefined,
        approved_tasks: approvedTasks,
      };

      const approveRes = await fetch(`/api/ai/proposals/${draftProposalId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!approveRes.ok) {
        const errJson = await approveRes.json();
        throw new Error(errJson.error || "Failed to approve proposal");
      }

      const approveJson = await approveRes.json();
      setCreatedContactId(approveJson.data.contact_id);
      setStep("success");
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error committing approved contact to CRM"
      );
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // 4. Reject / Discard Proposal
  const handleRejectProposal = async () => {
    if (!draftProposalId) {
      setStep("capture");
      return;
    }

    try {
      await fetch(`/api/ai/proposals/${draftProposalId}/reject`, {
        method: "POST",
      });
      // Reset flow
      handleReset();
    } catch {
      handleReset();
    }
  };

  const handleReset = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(null);
    setImagePreviewUrl(null);
    setAttachmentId(null);
    setOriginalNotes("");
    setDraftProposalId(null);
    setDraftSavedAt(null);
    setErrorMessage(null);
    setDuplicateMatches([]);
    setCreatedContactId(null);
    setStep("capture");
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Error Alert with Raw Input Preservation */}
      {errorMessage && (
        <Alert variant="danger" className="animate-in fade-in duration-fast">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Action Failed</p>
                <p className="text-xs mt-0.5 text-text-secondary">{errorMessage}</p>
                <p className="text-[11px] mt-1 text-text-muted">
                  Your uploaded image and original notes remain completely preserved below.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="p-1 text-text-muted hover:text-text-primary"
              aria-label="Dismiss alert"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </Alert>
      )}

      {/* STEP 1: CAPTURE & NOTES INPUT */}
      {step === "capture" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Card Capture Box (Left / Top) */}
          <div className="lg:col-span-5 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Camera className="h-4 w-4 text-primary" />
                  Business Card Photograph
                </CardTitle>
                <CardDescription className="text-xs">
                  Take a photo on mobile or choose an image file (JPEG, PNG, WebP up to 10MB).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {imagePreviewUrl ? (
                  <div className="relative rounded-control overflow-hidden border border-border bg-surface-muted aspect-[3/2] flex items-center justify-center">
                    <Image
                      src={imagePreviewUrl}
                      alt="Business card preview"
                      fill
                      className="object-contain"
                    />
                    <div className="absolute bottom-2 right-2 flex items-center gap-1.5 bg-surface/90 backdrop-blur-sm p-1 rounded-control border border-border shadow-sm">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Retake
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={handleRemoveImage}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="border-2 border-dashed border-border rounded-control p-6 text-center hover:border-primary/50 transition-colors bg-surface-muted/30">
                      <div className="mx-auto h-12 w-12 rounded-pill bg-primary/10 flex items-center justify-center text-primary mb-3">
                        <Camera className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-medium text-text-primary">
                        No card captured yet
                      </p>
                      <p className="text-xs text-text-muted mt-1">
                        Use mobile camera for fastest capture
                      </p>

                      <div className="flex flex-col sm:flex-row items-center justify-center gap-2 mt-4">
                        {/* Mobile Camera input (capture="environment") */}
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          className="w-full sm:w-auto"
                          onClick={() => cameraInputRef.current?.click()}
                        >
                          <Camera className="h-4 w-4 mr-1.5" />
                          Snap Photo
                        </Button>

                        {/* File Upload fallback */}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full sm:w-auto"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-4 w-4 mr-1.5" />
                          Choose File
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Hidden input elements */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />

                {/* Exhibition Context Fields */}
                <div className="pt-2 border-t border-border space-y-3 text-xs">
                  <p className="font-semibold text-text-primary uppercase tracking-wider text-[10px]">
                    Exhibition & Event Context
                  </p>
                  <div>
                    <label className="block text-text-secondary mb-1">Event Name</label>
                    <Input
                      value={exhibitionName}
                      onChange={(e) => setExhibitionName(e.target.value)}
                      placeholder="e.g. Gulfood 2026, SIAL Paris"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-text-secondary mb-1">Date</label>
                      <Input
                        type="date"
                        value={exhibitionDate}
                        onChange={(e) => setExhibitionDate(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-text-secondary mb-1">City / Country</label>
                      <Input
                        value={exhibitionLocation}
                        onChange={(e) => setExhibitionLocation(e.target.value)}
                        placeholder="Dubai, UAE"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Meeting Notes Box (Right) */}
          <div className="lg:col-span-7 space-y-4">
            <Card className="h-full flex flex-col">
              <CardHeader className="pb-3 flex flex-row items-start justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    Original Meeting Notes
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Quickly jot down buyer requirements, quantities, packaging specs, and discussion points.
                  </CardDescription>
                </div>
                {draftSavedAt && (
                  <Badge variant="outline" className="text-[10px] text-text-muted">
                    Saved at {draftSavedAt}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="flex-1 flex flex-col space-y-4">
                <VoiceNoteRecorder
                  disabled={step !== "capture"}
                  onTranscriptReady={(transcript) =>
                    setOriginalNotes((prev) =>
                      prev.trim()
                        ? `${prev.trim()}\n\n[Voice note transcript]: ${transcript}`
                        : `[Voice note transcript]: ${transcript}`
                    )
                  }
                />
                <Textarea
                  value={originalNotes}
                  onChange={(e) => setOriginalNotes(e.target.value)}
                  placeholder="Met with Ahmed at booth. Interested in 500g spaghetti, private label, 2x 40ft FCL monthly delivery to Port of Jebel Ali. Target price $12.50/carton. Requested formal quotation and sample batch within 3 days..."
                  className="flex-1 min-h-[220px] text-sm leading-relaxed p-3"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSavingDraft || (!originalNotes && !imageFile)}
                    onClick={handleSaveDraft}
                  >
                    <Save className="h-4 w-4 mr-1.5" />
                    {isSavingDraft ? "Saving Draft..." : "Save Draft Checkpoint"}
                  </Button>

                  <Button
                    type="button"
                    variant="default"
                    size="default"
                    className="ml-auto"
                    onClick={handleRunAI}
                  >
                    <Sparkles className="h-4 w-4 mr-1.5" />
                    Organize with AI
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* STEP 2: ANALYZING STATE */}
      {step === "analyzing" && (
        <Card className="p-12 text-center max-w-lg mx-auto space-y-4">
          <div className="mx-auto h-16 w-16 rounded-pill bg-primary/10 flex items-center justify-center text-primary animate-pulse">
            <Sparkles className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-primary">
              AI Entity Extraction in Progress
            </h3>
            <p className="text-xs text-text-muted mt-1">
              {processingStatus || "Structuring card OCR and buyer specifications..."}
            </p>
          </div>
          <div className="flex justify-center items-center gap-2 pt-4">
            <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
            <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
            <span className="h-2 w-2 rounded-full bg-primary animate-bounce" />
          </div>
          <p className="text-[11px] text-text-muted pt-2">
            Generative AI analyzes strictly as an assistant. You will review and approve all proposed fields before committing.
          </p>
        </Card>
      )}

      {/* STEP 3: HUMAN REVIEW & EDIT SCREEN */}
      {step === "review" && (
        <div className="space-y-6">
          {/* Header Actions Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-surface rounded-card border border-border">
            <div>
              <h2 className="text-base font-bold text-text-primary flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Human Review & Verification
              </h2>
              <p className="text-xs text-text-muted">
                Review and edit extracted values. Only fields and tasks you confirm will be saved to CRM.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRejectProposal}
              >
                Discard Proposal
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                disabled={isSubmittingApproval}
                onClick={handleApproveProposal}
              >
                <Check className="h-4 w-4 mr-1.5" />
                {isSubmittingApproval ? "Saving to CRM..." : "Approve & Save Lead"}
              </Button>
            </div>
          </div>

          {/* Potential Duplicate Alert Banner */}
          {duplicateMatches.length > 0 && (
            <Alert variant="warning" className="border-warning/30 bg-warning/5">
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-text-primary">
                      Potential Existing Contact Detected ({duplicateMatches.length})
                    </p>
                    <p className="text-xs text-text-secondary mt-0.5">
                      To prevent duplicate records, choose whether to link this meeting to an existing contact or create a brand new profile. Records are never auto-merged.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {duplicateMatches.map((match) => (
                    <div
                      key={match.id}
                      className={`p-3 rounded-control border text-xs cursor-pointer transition-colors ${
                        contactMode === "link_existing" && selectedExistingContactId === match.id
                          ? "border-primary bg-primary/5"
                          : "border-border bg-surface hover:bg-surface-muted/50"
                      }`}
                      onClick={() => {
                        setContactMode("link_existing");
                        setSelectedExistingContactId(match.id);
                      }}
                    >
                      <div className="flex items-center justify-between font-semibold text-text-primary">
                        <span>{match.fullName}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {match.matchReason}
                        </Badge>
                      </div>
                      <p className="text-text-muted mt-0.5">
                        {match.jobTitle ? `${match.jobTitle} • ` : ""}
                        {match.companyName || "No Company"}
                      </p>
                      <p className="text-text-secondary text-[11px] mt-1 truncate">
                        {match.email || match.phone || "No direct contact details"}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-3 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="contact_mode"
                      checked={contactMode === "create_new"}
                      onChange={() => {
                        setContactMode("create_new");
                        setSelectedExistingContactId(null);
                      }}
                    />
                    <span>Create as a distinct new contact</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="contact_mode"
                      checked={contactMode === "link_existing"}
                      onChange={() => {
                        if (duplicateMatches[0]) {
                          setContactMode("link_existing");
                          setSelectedExistingContactId(duplicateMatches[0].id);
                        }
                      }}
                    />
                    <span>Link interaction to selected existing contact</span>
                  </label>
                </div>
              </div>
            </Alert>
          )}

          {/* Form Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Card Image & Context */}
            <div className="lg:col-span-4 space-y-4">
              {imagePreviewUrl ? (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-wider text-text-muted">
                      Source Card Image
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="relative rounded-control overflow-hidden border border-border bg-surface-muted aspect-[3/2]">
                      <Image
                        src={imagePreviewUrl}
                        alt="Scanned business card"
                        fill
                        className="object-contain"
                      />
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-text-muted">
                    Original Notes Evidence
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-text-secondary whitespace-pre-wrap bg-surface-muted p-2.5 rounded-control max-h-48 overflow-y-auto font-mono">
                    {originalNotes || "No notes recorded."}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Right: Editable Proposal Fields */}
            <div className="lg:col-span-8 space-y-6">
              {/* Section 1: Contact & Company Identity */}
              <Card>
                <CardHeader className="pb-3 border-b border-border">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    Contact & Company Identity
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Full Name *
                    </label>
                    <Input
                      value={contactFullName}
                      onChange={(e) => setContactFullName(e.target.value)}
                      placeholder="e.g. Ahmed Al-Mansoor"
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Company Name *
                    </label>
                    <div className="relative">
                      <Building className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-2.5" />
                      <Input
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. Gulf Trading & Import LLC"
                        className="text-xs pl-8"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Job Title
                    </label>
                    <Input
                      value={contactJobTitle}
                      onChange={(e) => setContactJobTitle(e.target.value)}
                      placeholder="e.g. Procurement Director"
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Work Email
                    </label>
                    <div className="relative">
                      <Mail className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-2.5" />
                      <Input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="text-xs pl-8"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Phone / WhatsApp
                    </label>
                    <div className="relative">
                      <Phone className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-2.5" />
                      <Input
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="+971 50 123 4567"
                        className="text-xs pl-8"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Website URL
                    </label>
                    <div className="relative">
                      <Globe className="h-3.5 w-3.5 text-text-muted absolute left-2.5 top-2.5" />
                      <Input
                        value={contactWebsite}
                        onChange={(e) => setContactWebsite(e.target.value)}
                        placeholder="www.company.com"
                        className="text-xs pl-8"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Country Code (ISO 2-letter)
                    </label>
                    <Input
                      maxLength={2}
                      value={contactCountry}
                      onChange={(e) => setContactCountry(e.target.value.toUpperCase())}
                      placeholder="AE, US, DE, SA"
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      City
                    </label>
                    <Input
                      value={contactCity}
                      onChange={(e) => setContactCity(e.target.value)}
                      placeholder="Dubai"
                      className="text-xs"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Section 2: Structured Buyer Requirements */}
              <Card>
                <CardHeader className="pb-3 border-b border-border">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Tag className="h-4 w-4 text-primary" />
                    Structured Export Specifications & Requirements
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="md:col-span-2">
                    <label className="block text-text-secondary mb-1 font-medium">
                      Target Product Name *
                    </label>
                    <Input
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="e.g. 500g Durum Wheat Spaghetti"
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Specifications & Quality Grade
                    </label>
                    <Input
                      value={specifications}
                      onChange={(e) => setSpecifications(e.target.value)}
                      placeholder="e.g. 100% Semolina, 12.5% Protein"
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Packaging Format
                    </label>
                    <Input
                      value={packaging}
                      onChange={(e) => setPackaging(e.target.value)}
                      placeholder="e.g. 500g pillow pack, 20 units/carton"
                      className="text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Quantity Required
                    </label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        value={quantityValue}
                        onChange={(e) => setQuantityValue(e.target.value)}
                        placeholder="2"
                        className="text-xs w-1/2"
                      />
                      <Input
                        value={quantityUnit}
                        onChange={(e) => setQuantityUnit(e.target.value)}
                        placeholder="40ft FCL"
                        className="text-xs w-1/2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Delivery Cadence / Frequency
                    </label>
                    <Input
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value)}
                      placeholder="e.g. Monthly, Quarterly, Trial order"
                      className="text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="checkbox"
                      id="private_label"
                      checked={isPrivateLabel}
                      onChange={(e) => setIsPrivateLabel(e.target.checked)}
                      className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                    />
                    <label htmlFor="private_label" className="text-text-primary cursor-pointer">
                      OEM / Buyer Private Label Requested
                    </label>
                  </div>

                  <div>
                    <label className="block text-text-secondary mb-1 font-medium">
                      Target Price Stated by Buyer
                    </label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        step="0.01"
                        value={targetPriceValue}
                        onChange={(e) => setTargetPriceValue(e.target.value)}
                        placeholder="12.50"
                        className="text-xs w-2/3"
                      />
                      <Input
                        value={targetPriceCurrency}
                        onChange={(e) => setTargetPriceCurrency(e.target.value.toUpperCase())}
                        placeholder="USD"
                        maxLength={3}
                        className="text-xs w-1/3"
                      />
                    </div>
                  </div>

                  {/* Commercial Requests & Missing Info Badges */}
                  <div className="md:col-span-2 space-y-2 pt-2 border-t border-border">
                    {commercialRequests.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-text-secondary mb-1">
                          Commercial Requests:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {commercialRequests.map((req, idx) => (
                            <Badge key={idx} variant="secondary" className="text-[10px]">
                              {req}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {missingInfo.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-warning mb-1">
                          Missing Information Flagged:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {missingInfo.map((info, idx) => (
                            <Badge key={idx} variant="outline" className="text-[10px] text-warning border-warning/40">
                              {info}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Section 3: Selectable Next Actions (Tasks) */}
              <Card>
                <CardHeader className="pb-3 border-b border-border">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    Proposed Next Actions & Tasks
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Only checked tasks will be created and assigned in CRM.
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {suggestedTasks.length === 0 ? (
                    <p className="text-xs text-text-muted">No automated tasks suggested.</p>
                  ) : (
                    suggestedTasks.map((task, idx) => (
                      <div
                        key={task.id}
                        className={`p-3 rounded-control border flex items-start gap-3 transition-colors ${
                          task.selected
                            ? "border-primary/50 bg-primary/5"
                            : "border-border bg-surface-muted/30 opacity-70"
                        }`}
                      >
                        <input
                          type="checkbox"
                          id={`task-${idx}`}
                          checked={task.selected}
                          onChange={(e) => {
                            const updated = [...suggestedTasks];
                            updated[idx].selected = e.target.checked;
                            setSuggestedTasks(updated);
                          }}
                          className="mt-0.5 rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <div className="flex-1 text-xs">
                          <label
                            htmlFor={`task-${idx}`}
                            className="font-semibold text-text-primary block cursor-pointer"
                          >
                            {task.title}
                          </label>
                          <p className="text-text-muted text-[11px] mt-0.5">
                            {task.description}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Due in {task.dueDays}d
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: SUCCESS CONFIRMATION */}
      {step === "success" && (
        <Card className="p-8 text-center max-w-md mx-auto space-y-4">
          <div className="mx-auto h-14 w-14 rounded-pill bg-success/10 flex items-center justify-center text-success">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-primary">
              Lead Successfully Approved!
            </h3>
            <p className="text-xs text-text-muted mt-1">
              Contact identity, company profile, meeting interaction, and approved tasks are now active in your workspace.
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-4">
            {createdContactId && (
              <Link
                href="/app/contacts"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-button text-sm font-medium transition-colors duration-fast bg-primary text-primary-foreground hover:bg-primary-hover h-10 px-4 py-2 select-none"
              >
                View Saved Contacts
              </Link>
            )}
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={handleReset}
            >
              Capture Another Exhibition Lead
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
