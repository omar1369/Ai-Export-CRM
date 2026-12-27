import { createClient } from "@/lib/supabase/server";
import {
  validateImageSignature,
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  AllowedImageMimeType,
  DuplicateCheckQuery,
} from "@/lib/validation/capture";
import {
  ApproveProposalInput,
  BusinessCardExtractionV1,
  CaptureLeadProposalV1,
  MeetingOrganizationV1,
} from "@/lib/ai/schemas";
import {
  extractBusinessCardFromImage,
  getActiveAiModelIdentifier,
  organizeMeetingNotes,
} from "@/lib/ai/gemini";
import { Role } from "@/lib/auth/authorization";

export interface SaveDraftParams {
  id?: string;
  attachmentId?: string | null;
  originalNotes: string;
  exhibitionName?: string | null;
  exhibitionDate?: string | null;
  exhibitionLocation?: string | null;
}

export interface RunExtractionParams {
  proposalId?: string;
  attachmentId?: string | null;
  originalNotes: string;
  exhibitionContext?: {
    name?: string | null;
    date?: string | null;
    location?: string | null;
  };
}

export interface DuplicateContactMatch {
  id: string;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  matchReason: string;
}

/**
 * 1. Validates and uploads a business card image to private Supabase Storage.
 */
export async function uploadCardImage(
  organizationId: string,
  userId: string,
  fileBuffer: Uint8Array,
  filename: string,
  declaredMimeType: string
): Promise<{
  attachmentId: string;
  storagePath: string;
  signedUrl: string;
}> {
  // Validate file size
  if (fileBuffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("File exceeds maximum allowed size of 10MB");
  }

  // Validate declared MIME type
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(declaredMimeType as AllowedImageMimeType)) {
    throw new Error("Unsupported image type. Only JPEG, PNG, and WebP are allowed.");
  }

  // Validate binary magic signature
  const sigCheck = validateImageSignature(fileBuffer);
  if (!sigCheck.valid) {
    throw new Error(sigCheck.error || "Corrupted or invalid image file signature");
  }

  const supabase = await createClient();
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, "0");
  const ext = declaredMimeType === "image/png" ? "png" : declaredMimeType === "image/webp" ? "webp" : "jpg";
  const uniqueId = crypto.randomUUID();
  const storagePath = `${organizationId}/${year}/${month}/${uniqueId}.${ext}`;

  // Upload to Supabase private storage
  const { error: uploadError } = await supabase.storage
    .from("business-cards")
    .upload(storagePath, fileBuffer, {
      contentType: declaredMimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to upload business card image to storage: ${uploadError.message}`);
  }

  // Record attachment in database
  const { data: attachment, error: insertError } = await supabase
    .from("attachments")
    .insert({
      organization_id: organizationId,
      storage_bucket: "business-cards",
      storage_path: storagePath,
      original_filename: filename,
      mime_type: declaredMimeType,
      size_bytes: fileBuffer.length,
      uploaded_by: userId,
    })
    .select("id")
    .single();

  if (insertError || !attachment) {
    throw new Error(insertError?.message || "Failed to record attachment in database");
  }

  // Create short-lived signed URL for Vision API access
  const { data: signedData } = await supabase.storage
    .from("business-cards")
    .createSignedUrl(storagePath, 3600);

  const signedUrl = signedData?.signedUrl || `/api/attachments/${attachment.id}/preview`;

  return {
    attachmentId: attachment.id,
    storagePath,
    signedUrl,
  };
}

/**
 * 2. Saves an initial draft checkpoint before or during AI processing.
 */
export async function saveCaptureDraft(
  organizationId: string,
  userId: string,
  params: SaveDraftParams
): Promise<{ proposalId: string }> {
  const supabase = await createClient();

  const rawInput = {
    original_notes: params.originalNotes,
    exhibition_name: params.exhibitionName || null,
    exhibition_date: params.exhibitionDate || null,
    exhibition_location: params.exhibitionLocation || null,
    attachment_id: params.attachmentId || null,
  };

  if (params.id) {
    // Update existing draft
    const { data, error } = await supabase
      .from("ai_proposals")
      .update({
        raw_input: rawInput,
        attachment_id: params.attachmentId || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id)
      .eq("organization_id", organizationId)
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to update draft proposal");
    }
    return { proposalId: data.id };
  }

  // Create new draft
  const { data, error } = await supabase
    .from("ai_proposals")
    .insert({
      organization_id: organizationId,
      created_by: userId,
      attachment_id: params.attachmentId || null,
      proposal_type: "capture_lead",
      status: "draft",
      raw_input: rawInput,
      proposed_output: {},
      model_identifier: "gemini/pending",
      prompt_version: "1.0.0",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to persist capture draft");
  }

  return { proposalId: data.id };
}

/**
 * 3. Runs AI extraction with retry/error preservation.
 */
export async function runCaptureExtraction(
  organizationId: string,
  userId: string,
  params: RunExtractionParams
): Promise<{
  proposalId: string;
  proposal: CaptureLeadProposalV1;
}> {
  const supabase = await createClient();

  // Save/ensure draft proposal exists
  let proposalId = params.proposalId;
  if (!proposalId) {
    const draftRes = await saveCaptureDraft(organizationId, userId, {
      attachmentId: params.attachmentId,
      originalNotes: params.originalNotes,
      exhibitionName: params.exhibitionContext?.name,
      exhibitionDate: params.exhibitionContext?.date,
      exhibitionLocation: params.exhibitionContext?.location,
    });
    proposalId = draftRes.proposalId;
  }

  let cardExtraction: BusinessCardExtractionV1 | null = null;
  let meetingOrganization: MeetingOrganizationV1 | null = null;

  try {
    // Run business card OCR and meeting note organization concurrently to meet the 60s capture target
    const cardPromise = (async (): Promise<BusinessCardExtractionV1 | null> => {
      if (!params.attachmentId) return null;
      const { data: attachment } = await supabase
        .from("attachments")
        .select("storage_path")
        .eq("id", params.attachmentId)
        .eq("organization_id", organizationId)
        .single();

      if (!attachment?.storage_path) return null;
      const { data: signedData } = await supabase.storage
        .from("business-cards")
        .createSignedUrl(attachment.storage_path, 3600);

      const cardImageUrl = signedData?.signedUrl || "";
      if (!cardImageUrl) return null;
      return extractBusinessCardFromImage(cardImageUrl);
    })();

    const meetingPromise =
      params.originalNotes && params.originalNotes.trim().length > 0
        ? organizeMeetingNotes(params.originalNotes, params.exhibitionContext)
        : Promise.resolve(null);

    [cardExtraction, meetingOrganization] = await Promise.all([cardPromise, meetingPromise]);

    const proposedOutput: CaptureLeadProposalV1 = {
      schema_version: "1.0.0",
      card: cardExtraction,
      meeting: meetingOrganization,
    };

    // Update proposal record to pending_review
    await supabase
      .from("ai_proposals")
      .update({
        status: "pending_review",
        proposed_output: proposedOutput,
        model_identifier: getActiveAiModelIdentifier(),
        prompt_version: "1.0.0",
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", proposalId)
      .eq("organization_id", organizationId);

    return {
      proposalId,
      proposal: proposedOutput,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "AI extraction encountered an unexpected error";

    // Mark proposal failed while preserving original inputs and attachment
    await supabase
      .from("ai_proposals")
      .update({
        status: "failed",
        error_message: errorMessage,
        updated_at: new Date().toISOString(),
      })
      .eq("id", proposalId)
      .eq("organization_id", organizationId);

    throw new Error(errorMessage);
  }
}

/**
 * 4. Checks for duplicate contacts without auto-merging.
 */
export async function checkDuplicateContacts(
  organizationId: string,
  query: DuplicateCheckQuery
): Promise<DuplicateContactMatch[]> {
  const supabase = await createClient();
  const matches: DuplicateContactMatch[] = [];

  // Search by email if provided
  if (query.email && query.email.trim().length > 0) {
    const { data: emailMatches } = await supabase
      .from("contacts")
      .select("id, full_name, job_title, email, phone, external_companies(name)")
      .eq("organization_id", organizationId)
      .ilike("email", query.email.trim())
      .is("archived_at", null)
      .limit(5);

    if (emailMatches) {
      for (const c of emailMatches) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const comp = c.external_companies as any;
        matches.push({
          id: c.id,
          fullName: c.full_name,
          jobTitle: c.job_title,
          email: c.email,
          phone: c.phone,
          companyName: comp?.name || null,
          matchReason: `Exact email match (${c.email})`,
        });
      }
    }
  }

  // Search by phone if provided and not already matched
  if (query.phone && query.phone.trim().length >= 5) {
    const { data: phoneMatches } = await supabase
      .from("contacts")
      .select("id, full_name, job_title, email, phone, external_companies(name)")
      .eq("organization_id", organizationId)
      .ilike("phone", `%${query.phone.trim()}%`)
      .is("archived_at", null)
      .limit(5);

    if (phoneMatches) {
      for (const c of phoneMatches) {
        if (!matches.some((m) => m.id === c.id)) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const comp = c.external_companies as any;
          matches.push({
            id: c.id,
            fullName: c.full_name,
            jobTitle: c.job_title,
            email: c.email,
            phone: c.phone,
            companyName: comp?.name || null,
            matchReason: `Matching telephone number (${c.phone})`,
          });
        }
      }
    }
  }

  return matches;
}

/**
 * 5. Approves a proposal, creating/linking contacts, companies, interactions, requirements, and tasks.
 */
export async function approveCaptureProposal(
  organizationId: string,
  userId: string,
  userRole: Role,
  proposalId: string,
  input: ApproveProposalInput
): Promise<{
  contactId: string;
  interactionId: string;
}> {
  const supabase = await createClient();

  // 1. Fetch and verify proposal belongs to this organization
  const { data: proposal, error: propError } = await supabase
    .from("ai_proposals")
    .select("id, status, attachment_id")
    .eq("id", proposalId)
    .eq("organization_id", organizationId)
    .single();

  if (propError || !proposal) {
    throw new Error("AI Proposal not found or inaccessible");
  }

  if (proposal.status === "approved") {
    throw new Error("This proposal has already been approved");
  }

  // 2. Company Resolution (find by name in org or insert)
  let companyId: string | null = null;
  const companyNameTrimmed = input.company.name.trim();

  const { data: existingCompany } = await supabase
    .from("external_companies")
    .select("id")
    .eq("organization_id", organizationId)
    .ilike("name", companyNameTrimmed)
    .is("archived_at", null)
    .maybeSingle();

  if (existingCompany) {
    companyId = existingCompany.id;
  } else {
    const { data: newCompany, error: compErr } = await supabase
      .from("external_companies")
      .insert({
        organization_id: organizationId,
        name: companyNameTrimmed,
        website: input.company.website || null,
        country_code: input.company.country_code || null,
        city: input.company.city || null,
      })
      .select("id")
      .single();

    if (compErr || !newCompany) {
      throw new Error(compErr?.message || "Failed to create company record");
    }
    companyId = newCompany.id;
  }

  // 3. Contact Resolution (Option B Permission Model)
  let contactId: string;

  if (input.contact_mode === "link_existing" && input.existing_contact_id) {
    // Verify existing contact exists in organization
    const { data: existingContact } = await supabase
      .from("contacts")
      .select("id")
      .eq("id", input.existing_contact_id)
      .eq("organization_id", organizationId)
      .single();

    if (!existingContact) {
      throw new Error("Target existing contact not found in this workspace");
    }
    contactId = existingContact.id;
  } else {
    // Create new contact
    // Employee can ONLY assign to self; Manager/Admin can assign to self or leave unassigned
    const assignedTo = userRole === "employee" ? userId : userId;

    const { data: newContact, error: contactErr } = await supabase
      .from("contacts")
      .insert({
        organization_id: organizationId,
        external_company_id: companyId,
        assigned_to: assignedTo,
        full_name: input.contact.full_name.trim(),
        job_title: input.contact.job_title || null,
        email: input.contact.email || null,
        phone: input.contact.phone || null,
        website: input.contact.website || null,
        country_code: input.contact.country_code || null,
        city: input.contact.city || null,
        lead_source: input.contact.lead_source || "exhibition",
        exhibition_name: input.contact.exhibition_name || null,
        exhibition_date: input.contact.exhibition_date || null,
        exhibition_location: input.contact.exhibition_location || null,
        created_by: userId,
      })
      .select("id")
      .single();

    if (contactErr || !newContact) {
      throw new Error(contactErr?.message || "Failed to create contact record");
    }
    contactId = newContact.id;
  }

  // 4. Create Interaction record with original raw notes
  const { data: interaction, error: intErr } = await supabase
    .from("interactions")
    .insert({
      organization_id: organizationId,
      contact_id: contactId,
      external_company_id: companyId,
      type: input.interaction.type || "exhibition_meeting",
      original_notes: input.interaction.original_notes,
      ai_summary: input.interaction.ai_summary || null,
      created_by: userId,
      exhibition_name: input.contact.exhibition_name || null,
    })
    .select("id")
    .single();

  if (intErr || !interaction) {
    throw new Error(intErr?.message || "Failed to create meeting interaction record");
  }

  // 5. Link Attachment to Contact and Interaction if one was uploaded
  if (proposal.attachment_id) {
    await supabase
      .from("attachments")
      .update({
        contact_id: contactId,
        interaction_id: interaction.id,
      })
      .eq("id", proposal.attachment_id)
      .eq("organization_id", organizationId);
  }

  // 6. Create Buyer Requirements if present
  if (input.buyer_requirements) {
    await supabase.from("buyer_requirements").insert({
      organization_id: organizationId,
      interaction_id: interaction.id,
      contact_id: contactId,
      product_name: input.buyer_requirements.product_name,
      specifications: input.buyer_requirements.specifications || null,
      packaging: input.buyer_requirements.packaging || null,
      quantity_value: input.buyer_requirements.quantity_value || null,
      quantity_unit: input.buyer_requirements.quantity_unit || null,
      frequency: input.buyer_requirements.frequency || null,
      private_label: input.buyer_requirements.private_label || false,
      target_price_value: input.buyer_requirements.target_price_value || null,
      target_price_currency: input.buyer_requirements.target_price_currency || null,
      commercial_request: input.buyer_requirements.commercial_request || null,
      missing_information: input.buyer_requirements.missing_information || null,
    });
  }

  // 7. Create user-approved tasks (only explicitly approved ones)
  if (input.approved_tasks && input.approved_tasks.length > 0) {
    for (const task of input.approved_tasks) {
      await supabase.from("tasks").insert({
        organization_id: organizationId,
        contact_id: contactId,
        external_company_id: companyId,
        assigned_to: userId,
        created_by: userId,
        title: task.title,
        description: task.description || null,
        due_at: task.due_at || null,
        priority: task.priority || "medium",
        status: "pending",
      });
    }
  }

  // 8. Mark proposal approved
  await supabase
    .from("ai_proposals")
    .update({
      status: "approved",
      approved_by: userId,
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", proposalId)
    .eq("organization_id", organizationId);

  return {
    contactId,
    interactionId: interaction.id,
  };
}

/**
 * 6. Rejects a proposal.
 */
export async function rejectCaptureProposal(
  organizationId: string,
  userId: string,
  proposalId: string
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("ai_proposals")
    .update({
      status: "rejected",
      rejected_by: userId,
      rejected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", proposalId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(error.message || "Failed to reject proposal");
  }
}
