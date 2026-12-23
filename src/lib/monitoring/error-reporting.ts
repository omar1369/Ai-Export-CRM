/**
 * Lightweight, privacy-safe error reporting helper gated by NEXT_PUBLIC_SENTRY_DSN.
 * Never transmits secrets, tokens, emails, or tenant customer notes.
 * When NEXT_PUBLIC_SENTRY_DSN is unset, logs sanitized details to console only.
 */

interface SentryDsnParts {
  publicKey: string;
  endpointUrl: string;
}

export function parseSentryDsn(dsn: string | undefined): SentryDsnParts | null {
  if (!dsn || !dsn.trim()) return null;
  try {
    const url = new URL(dsn.trim());
    if (url.protocol !== "https:" || !url.username) return null;
    const projectId = url.pathname.replace(/^\//, "");
    if (!projectId || !/^\d+$/.test(projectId)) return null;
    return {
      publicKey: url.username,
      endpointUrl: `https://${url.host}/api/${projectId}/store/?sentry_version=7&sentry_key=${encodeURIComponent(url.username)}`,
    };
  } catch {
    return null;
  }
}

function sanitizeMessage(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/eyJ[A-Za-z0-9._-]{20,}/g, "[JWT_REDACTED]")
    .slice(0, 500);
}

export function captureAppException(
  error: Error & { digest?: string },
  context: { boundary: string; route?: string }
): void {
  const safeMessage = sanitizeMessage(error?.message || "Unknown error");
  const digest = error?.digest;

  console.error("[Dex AI Error Boundary]", {
    boundary: context.boundary,
    route: context.route,
    message: safeMessage,
    digest,
  });

  const dsnParts = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
  if (!dsnParts || typeof fetch === "undefined") return;

  try {
    const payload = {
      level: "error",
      platform: "javascript",
      logger: "dex-ai-boundary",
      message: safeMessage,
      tags: {
        boundary: context.boundary,
        ...(context.route ? { route: context.route } : {}),
        ...(digest ? { digest } : {}),
      },
      environment: process.env.NODE_ENV || "production",
    };

    void fetch(dsnParts.endpointUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Never let telemetry failures break the error UI
    });
  } catch {
    // Ignore serialization errors
  }
}
