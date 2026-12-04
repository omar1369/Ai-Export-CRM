import { createClient } from "@/lib/supabase/server";
import { Role, ForbiddenError } from "@/lib/auth/authorization";
import {
  decryptOAuthToken,
  encryptOAuthToken,
} from "@/lib/integrations/token-crypto";
import {
  EmailProviderOAuthStatus,
  PilotCsvTemplate,
  RawProviderEmailMessage,
  fetchGmailRecentMessages,
  filterMessagesByContactAllowlist,
  getEmailOAuthReadiness,
  getPilotCsvTemplates,
  sendGmailMessage,
} from "@/lib/integrations/inbox-providers";
import {
  EMAIL_PROVIDER_LABELS,
  EmailProvider,
  SOURCE_ENTITY_LABELS,
  SOURCE_MODE_LABELS,
  SOURCE_OF_TRUTH_ENTITIES,
  SourceMode,
  SourceOfTruthEntity,
} from "@/lib/validation/integrations";

export interface SanitizedEmailConnection {
  id: string;
  provider: EmailProvider;
  providerLabel: string;
  accountEmail: string;
  syncMode: "allowlist_contacts_only";
  status: string;
  lastSyncedAt: string | null;
  lastSyncSummary: Record<string, unknown>;
}

export interface SourceMappingRecord {
  entityType: SourceOfTruthEntity;
  entityLabel: string;
  sourceMode: SourceMode;
  sourceModeLabel: string;
  providerLabel: string | null;
  fieldMapping: Record<string, string>;
}

export interface TenantIntegrationsOverview {
  activeProvider: EmailProvider;
  oauthReadiness: EmailProviderOAuthStatus;
  connection: SanitizedEmailConnection | null;
  allowlistedContactsCount: number;
  syncedMessagesCount: number;
  sourceMappings: SourceMappingRecord[];
  csvTemplates: PilotCsvTemplate[];
}

export async function getTenantIntegrationsOverview(
  orgId: string,
  userId: string
): Promise<TenantIntegrationsOverview> {
  const supabase = await createClient();

  const [
    { data: settingsRow },
    { data: connRow },
    { data: mappingsRows },
    { count: contactsCount },
    { count: syncedCount },
  ] = await Promise.all([
    supabase
      .from("organization_settings")
      .select("feature_flags")
      .eq("organization_id", orgId)
      .maybeSingle(),
    supabase
      .from("tenant_email_connections")
      .select(
        "id, provider, account_email, sync_mode, status, last_synced_at, last_sync_summary"
      )
      .eq("organization_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("tenant_source_of_truth_mappings")
      .select("*")
      .eq("organization_id", orgId),
    supabase
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .not("email", "is", null)
      .is("archived_at", null),
    supabase
      .from("synced_email_messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId),
  ]);

  const flags =
    (settingsRow?.feature_flags as Record<string, unknown> | null) || {};
  const activeProvider: EmailProvider =
    flags.active_email_provider === "outlook" ? "outlook" : "gmail";

  const connection: SanitizedEmailConnection | null = connRow
    ? {
        id: String(connRow.id),
        provider: (connRow.provider as EmailProvider) || activeProvider,
        providerLabel:
          EMAIL_PROVIDER_LABELS[(connRow.provider as EmailProvider) || activeProvider],
        accountEmail: String(connRow.account_email),
        syncMode: "allowlist_contacts_only",
        status: String(connRow.status || "connected"),
        lastSyncedAt: connRow.last_synced_at ? String(connRow.last_synced_at) : null,
        lastSyncSummary:
          (connRow.last_sync_summary as Record<string, unknown>) || {},
      }
    : null;

  const existingByEntity = new Map<string, Record<string, unknown>>();
  for (const r of (mappingsRows || []) as Array<Record<string, unknown>>) {
    existingByEntity.set(String(r.entity_type), r);
  }

  const sourceMappings: SourceMappingRecord[] = SOURCE_OF_TRUTH_ENTITIES.map(
    (entityType) => {
      const saved = existingByEntity.get(entityType);
      const sourceMode = (saved?.source_mode as SourceMode) || "crm_native";
      return {
        entityType,
        entityLabel: SOURCE_ENTITY_LABELS[entityType],
        sourceMode,
        sourceModeLabel: SOURCE_MODE_LABELS[sourceMode],
        providerLabel: saved?.provider_label ? String(saved.provider_label) : null,
        fieldMapping:
          (saved?.field_mapping as Record<string, string> | undefined) || {},
      };
    }
  );

  return {
    activeProvider,
    oauthReadiness: getEmailOAuthReadiness(activeProvider),
    connection,
    allowlistedContactsCount: contactsCount || 0,
    syncedMessagesCount: syncedCount || 0,
    sourceMappings,
    csvTemplates: getPilotCsvTemplates(),
  };
}

/**
 * Sets the organization's single chosen active email sync provider (Gmail OR Outlook).
 */
export async function setOrganizationEmailProvider(
  orgId: string,
  callerRole: Role,
  provider: EmailProvider
): Promise<EmailProvider> {
  if (callerRole !== "admin") {
    throw new ForbiddenError(
      "Only Administrators can change the workspace email integration provider."
    );
  }

  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("organization_settings")
    .select("feature_flags")
    .eq("organization_id", orgId)
    .maybeSingle();

  const existingFlags =
    (settings?.feature_flags as Record<string, unknown> | null) || {};
  const nextFlags = {
    ...existingFlags,
    active_email_provider: provider,
  };

  await supabase
    .from("organization_settings")
    .upsert(
      {
        organization_id: orgId,
        feature_flags: nextFlags,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id" }
    );

  return provider;
}

export async function updateSourceOfTruthMapping(
  orgId: string,
  userId: string,
  callerRole: Role,
  input: {
    entity_type: SourceOfTruthEntity;
    source_mode: SourceMode;
    provider_label?: string | null;
    field_mapping?: Record<string, string>;
  }
): Promise<SourceMappingRecord> {
  if (callerRole !== "admin") {
    throw new ForbiddenError(
      "Only Administrators can update source-of-truth integration mappings."
    );
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tenant_source_of_truth_mappings")
    .upsert(
      {
        organization_id: orgId,
        entity_type: input.entity_type,
        source_mode: input.source_mode,
        provider_label: input.provider_label?.trim() || null,
        field_mapping: input.field_mapping || {},
        updated_by: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,entity_type" }
    );

  if (error) {
    throw new Error(`Failed to save source mapping: ${error.message}`);
  }

  return {
    entityType: input.entity_type,
    entityLabel: SOURCE_ENTITY_LABELS[input.entity_type],
    sourceMode: input.source_mode,
    sourceModeLabel: SOURCE_MODE_LABELS[input.source_mode],
    providerLabel: input.provider_label?.trim() || null,
    fieldMapping: input.field_mapping || {},
  };
}

export async function saveConnectedMailboxTokens(params: {
  orgId: string;
  userId: string;
  provider: EmailProvider;
  accountEmail: string;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tenant_email_connections")
    .upsert(
      {
        organization_id: params.orgId,
        user_id: params.userId,
        provider: params.provider,
        account_email: params.accountEmail.toLowerCase(),
        encrypted_access_token: encryptOAuthToken(params.accessToken),
        encrypted_refresh_token: params.refreshToken
          ? encryptOAuthToken(params.refreshToken)
          : null,
        token_expires_at: params.expiresAt,
        sync_mode: "allowlist_contacts_only",
        status: "connected",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,user_id" }
    );

  if (error) {
    throw new Error(`Failed to save encrypted OAuth connection: ${error.message}`);
  }
}

export async function disconnectMailboxConnection(
  orgId: string,
  userId: string
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tenant_email_connections")
    .delete()
    .eq("organization_id", orgId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(`Failed to disconnect mailbox: ${error.message}`);
  }
}

/**
 * Synchronizes mailbox messages strictly against allowlisted CRM contacts in `orgId`.
 * Non-contact/personal mail is discarded immediately and never stored.
 */
export async function syncUserAllowlistedInbox(
  orgId: string,
  userId: string,
  injectedMessages?: RawProviderEmailMessage[]
): Promise<{
  syncedCount: number;
  skippedNonContactCount: number;
}> {
  const supabase = await createClient();
  const { data: conn, error: connErr } = await supabase
    .from("tenant_email_connections")
    .select("*")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .single();

  if (connErr || !conn) {
    throw new Error("No connected email account found for this user.");
  }

  const provider = (conn.provider as EmailProvider) || "gmail";
  let rawMessages: RawProviderEmailMessage[] = [];
  if (injectedMessages) {
    rawMessages = injectedMessages;
  } else if (provider === "gmail") {
    const accessToken = decryptOAuthToken(String(conn.encrypted_access_token));
    rawMessages = await fetchGmailRecentMessages(accessToken, 25);
  } else {
    throw new Error(
      "Outlook Graph polling requires active Microsoft OAuth credentials in this workspace."
    );
  }

  const { data: contactsData } = await supabase
    .from("contacts")
    .select("id, email")
    .eq("organization_id", orgId)
    .not("email", "is", null)
    .is("archived_at", null);

  const contacts = (contactsData || []) as Array<{ id: string; email: string | null }>;
  const emailToContactId = new Map<string, string>();
  const allowlistedEmails: string[] = [];

  for (const c of contacts) {
    if (c.email) {
      const normalized = c.email.trim().toLowerCase();
      emailToContactId.set(normalized, String(c.id));
      allowlistedEmails.push(normalized);
    }
  }

  const filtered = filterMessagesByContactAllowlist(
    rawMessages,
    allowlistedEmails,
    String(conn.account_email)
  );

  let syncedCount = 0;
  for (const msg of filtered.accepted) {
    const contactId = emailToContactId.get(msg.matchedContactEmail);
    if (!contactId) continue;

    const { error: insErr } = await supabase
      .from("synced_email_messages")
      .upsert(
        {
          organization_id: orgId,
          connection_id: conn.id,
          contact_id: contactId,
          provider,
          external_message_id: msg.externalMessageId,
          thread_id: msg.threadId,
          direction: msg.direction,
          sender_email: msg.senderEmail,
          recipient_email: msg.recipientEmail,
          subject: msg.subject,
          snippet: msg.snippet,
          occurred_at: msg.occurredAt,
          synced_by: userId,
        },
        { onConflict: "organization_id,provider,external_message_id" }
      );
    if (!insErr) syncedCount += 1;
  }

  await supabase
    .from("tenant_email_connections")
    .update({
      last_synced_at: new Date().toISOString(),
      last_sync_summary: {
        syncedCount,
        skippedNonContactCount: filtered.skippedNonContactCount,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", orgId)
    .eq("id", String(conn.id));

  return {
    syncedCount,
    skippedNonContactCount: filtered.skippedNonContactCount,
  };
}

/**
 * Human-confirmed explicit send via user's own connected Gmail OAuth mailbox.
 * Never called automatically by AI.
 */
export async function sendDraftViaConnectedInbox(
  orgId: string,
  userId: string,
  draftId: string
): Promise<{ externalMessageId: string }> {
  const supabase = await createClient();

  const [{ data: conn }, { data: draft }] = await Promise.all([
    supabase
      .from("tenant_email_connections")
      .select("*")
      .eq("organization_id", orgId)
      .eq("user_id", userId)
      .single(),
    supabase
      .from("email_drafts")
      .select("*")
      .eq("organization_id", orgId)
      .eq("id", draftId)
      .single(),
  ]);

  if (!conn) {
    throw new Error("Connect your Gmail mailbox in Settings -> Integrations first.");
  }
  if (!draft) {
    throw new Error("Email draft not found.");
  }
  if (!draft.recipient_email) {
    throw new Error("Recipient email is missing on this draft.");
  }
  if (conn.provider !== "gmail") {
    throw new Error("Direct send currently supports connected Gmail accounts.");
  }

  const accessToken = decryptOAuthToken(String(conn.encrypted_access_token));
  const sent = await sendGmailMessage({
    accessToken,
    to: String(draft.recipient_email),
    subject: String(draft.subject),
    bodyText: String(draft.body),
  });

  const now = new Date().toISOString();
  await supabase
    .from("email_drafts")
    .update({
      status: "manually_sent",
      sent_at: now,
      updated_at: now,
    })
    .eq("organization_id", orgId)
    .eq("id", draftId);

  return { externalMessageId: sent.id };
}
