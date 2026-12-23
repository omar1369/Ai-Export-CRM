import type { Metadata } from "next";

export interface MetadataOptions {
  title?: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
}

const DEFAULT_TITLE = "Dex AI | Dedicated Relationship Desk for Export Teams";
const DEFAULT_DESCRIPTION =
  "Purpose-built relationship desk and lead capture platform for food, agricultural, and manufactured goods export trade teams.";

function getSafeBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

export function constructMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  path = "",
  noIndex = false,
}: MetadataOptions = {}): Metadata {
  const cleanTitle = title?.replace(/\s*(?:\||—|-)\s*Dex AI\s*$/i, "").trim();
  const formattedTitle = cleanTitle ? `${cleanTitle} | Dex AI` : DEFAULT_TITLE;
  const canonicalUrl = path || "/";
  const baseUrl = getSafeBaseUrl();

  return {
    metadataBase: new URL(baseUrl),
    // Return plain page title so root layout template ("%s | Dex AI") applies exactly once
    title: cleanTitle || DEFAULT_TITLE,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: formattedTitle,
      description,
      url: `${baseUrl}${path}`,
      siteName: "Dex AI",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: formattedTitle,
      description,
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

export function createMarketingMetadata(opts: {
  title: string;
  description: string;
  path?: string;
}): Metadata {
  return constructMetadata({
    title: opts.title,
    description: opts.description,
    path: opts.path,
  });
}
