import { EmailProvider } from "@/lib/validation/integrations";

export interface RawProviderEmailMessage {
  externalMessageId: string;
  threadId: string | null;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  snippet: string;
  occurredAt: string;
}

export interface AllowlistedMatchedMessage extends RawProviderEmailMessage {
  matchedContactEmail: string;
  direction: "inbound" | "outbound";
}

export interface AllowlistFilterResult {
  accepted: AllowlistedMatchedMessage[];
  skippedNonContactCount: number;
}

export interface EmailProviderOAuthStatus {
  provider: EmailProvider;
  isConfigured: boolean;
  missingEnvVars: string[];
}

export interface PilotCsvTemplate {
  id: string;
  title: string;
  entityType: string;
  description: string;
  filename: string;
  csvContent: string;
}

/**
 * Normalizes an email header (e.g. `"Alice <alice@buyer.com>"` -> `"alice@buyer.com"`).
 */
export function extractEmailAddress(rawHeader: string): string {
  const trimmed = (rawHeader || "").trim().toLowerCase();
  const angleMatch = trimmed.match(/<([^>]+)>/);
  const candidate = angleMatch ? angleMatch[1] : trimmed;
  return candidate.trim();
}

/**
 * STRICT CONTACT-ALLOWLIST PRIVACY GUARD:
 * Drops all personal, internal, or unknown mailbox messages unless either
 * `senderEmail` or `recipientEmail` matches an active CRM Contact email in the
 * caller's organization.
 */
export function filterMessagesByContactAllowlist(
  messages: RawProviderEmailMessage[],
  allowlistedContactEmails: string[],
  connectedMailboxEmail?: string | null
): AllowlistFilterResult {
  const allowSet = new Set(
    allowlistedContactEmails.map((e) => extractEmailAddress(e)).filter(Boolean)
  );
  const ownerEmail = connectedMailboxEmail
    ? extractEmailAddress(connectedMailboxEmail)
    : "";

  const accepted: AllowlistedMatchedMessage[] = [];
  let skippedNonContactCount = 0;

  for (const msg of messages) {
    const sender = extractEmailAddress(msg.senderEmail);
    const recipient = extractEmailAddress(msg.recipientEmail);

    const senderMatched = sender && allowSet.has(sender);
    const recipientMatched = recipient && allowSet.has(recipient);

    if (!senderMatched && !recipientMatched) {
      skippedNonContactCount += 1;
      continue;
    }

    const direction: "inbound" | "outbound" =
      senderMatched && sender !== ownerEmail ? "inbound" : "outbound";

    accepted.push({
      ...msg,
      senderEmail: sender,
      recipientEmail: recipient,
      matchedContactEmail: senderMatched ? sender : recipient,
      direction,
    });
  }

  return { accepted, skippedNonContactCount };
}

export function getEmailOAuthReadiness(
  provider: EmailProvider = "gmail"
): EmailProviderOAuthStatus {
  if (provider === "outlook") {
    const missing: string[] = [];
    if (!process.env.MICROSOFT_OAUTH_CLIENT_ID?.trim()) {
      missing.push("MICROSOFT_OAUTH_CLIENT_ID");
    }
    if (!process.env.MICROSOFT_OAUTH_CLIENT_SECRET?.trim()) {
      missing.push("MICROSOFT_OAUTH_CLIENT_SECRET");
    }
    return {
      provider: "outlook",
      isConfigured: missing.length === 0,
      missingEnvVars: missing,
    };
  }

  const missing: string[] = [];
  if (!process.env.GOOGLE_OAUTH_CLIENT_ID?.trim()) {
    missing.push("GOOGLE_OAUTH_CLIENT_ID");
  }
  if (!process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim()) {
    missing.push("GOOGLE_OAUTH_CLIENT_SECRET");
  }
  return {
    provider: "gmail",
    isConfigured: missing.length === 0,
    missingEnvVars: missing,
  };
}

export function buildGmailOAuthUrl(params: {
  redirectUri: string;
  state: string;
}): string {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error("GOOGLE_OAUTH_CLIENT_ID is not configured on the server.");
  }
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set(
    "scope",
    [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/userinfo.email",
    ].join(" ")
  );
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeGmailCodeForTokens(params: {
  code: string;
  redirectUri: string;
}): Promise<{
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string;
  accountEmail: string;
}> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth client credentials are not configured.");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: params.redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google token exchange failed: ${errText}`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };

  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const userInfo = (await userRes.json()) as { email?: string };
  if (!userInfo.email) {
    throw new Error("Could not resolve mailbox email from Google profile.");
  }

  const expiresAt = new Date(
    Date.now() + (tokenData.expires_in || 3600) * 1000
  ).toISOString();

  return {
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token || null,
    expiresAt,
    accountEmail: userInfo.email.toLowerCase(),
  };
}

export async function fetchGmailRecentMessages(
  accessToken: string,
  maxResults = 25
): Promise<RawProviderEmailMessage[]> {
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!listRes.ok) {
    const err = await listRes.text();
    throw new Error(`Gmail message list failed: ${err}`);
  }

  const listJson = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId?: string }>;
  };
  const items = listJson.messages || [];
  const results: RawProviderEmailMessage[] = [];

  for (const item of items.slice(0, 15)) {
    const detailRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!detailRes.ok) continue;

    const detail = (await detailRes.json()) as {
      id: string;
      threadId?: string;
      snippet?: string;
      internalDate?: string;
      payload?: {
        headers?: Array<{ name: string; value: string }>;
      };
    };

    const headers = detail.payload?.headers || [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

    results.push({
      externalMessageId: detail.id,
      threadId: detail.threadId || null,
      senderEmail: getHeader("From"),
      recipientEmail: getHeader("To"),
      subject: getHeader("Subject") || "(No Subject)",
      snippet: detail.snippet || "",
      occurredAt: detail.internalDate
        ? new Date(Number(detail.internalDate)).toISOString()
        : new Date().toISOString(),
    });
  }

  return results;
}

export async function sendGmailMessage(params: {
  accessToken: string;
  to: string;
  subject: string;
  bodyText: string;
}): Promise<{ id: string }> {
  const mime = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    "Content-Type: text/plain; charset=UTF-8",
    "",
    params.bodyText,
  ].join("\r\n");

  const encoded = Buffer.from(mime, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const res = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: encoded }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gmail send failed: ${err}`);
  }

  const data = (await res.json()) as { id: string };
  return { id: data.id };
}

export function getPilotCsvTemplates(): PilotCsvTemplate[] {
  return [
    {
      id: "contacts-template",
      title: "Buyers & Contacts Import Template",
      entityType: "contacts",
      description: "Universal columns mapped cleanly into /app/imports duplicate-safe wizard.",
      filename: "dex-ai-contacts-template.csv",
      csvContent:
        "full_name,email,phone,job_title,company_name,country_code,lead_source,notes\n" +
        '"Sample Buyer","buyer@example.com","+201000000000","Purchasing Manager","Mediterranean Trading Ltd","EG","exhibition","Met at trade booth; interested in standard cartons"\n',
    },
    {
      id: "price-list-template",
      title: "Export Price List & Packaging Template",
      entityType: "price_lists",
      description: "Standardized SKU, packaging format, MOQ, and export currency price template.",
      filename: "dex-ai-price-list-template.csv",
      csvContent:
        "sku_code,product_name,quality_grade,packaging_format,pack_size,unit,moq,unit_price\n" +
        '"SKU-EXPORT-01","Standard Export Item","Grade A","Export Carton","12 x 500g","cartons",100,24.50\n',
    },
    {
      id: "shipment-milestones-template",
      title: "Logistics Milestone Import Template",
      entityType: "shipments",
      description: "Track booking refs, ports, original planned dates, and actual updates.",
      filename: "dex-ai-shipments-template.csv",
      csvContent:
        "shipment_number,milestone_key,status,latest_estimated_date,actual_date,delay_reason,responsible_party\n" +
        '"SHP-202612-001","loaded_departed","completed","2026-12-12","2026-12-12","","Freight Forwarder"\n',
    },
  ];
}
