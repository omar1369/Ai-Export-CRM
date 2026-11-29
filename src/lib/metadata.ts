import type { Metadata } from "next";

export interface MetadataOptions {
  title?: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
}

const DEFAULT_TITLE = "AI Export CRM | Dedicated Relationship Desk for Export Teams";
const DEFAULT_DESCRIPTION =
  "Purpose-built relationship desk and lead capture platform for food, agricultural, and manufactured goods export trade teams.";

export function constructMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  path = "",
  noIndex = false,
}: MetadataOptions = {}): Metadata {
  const formattedTitle = title
    ? `${title} | AI Export CRM`
    : DEFAULT_TITLE;
  const canonicalUrl = path || "/";

  return {
    metadataBase: new URL("https://aiexportcrm.com"),
    title: formattedTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: formattedTitle,
      description,
      url: `https://aiexportcrm.com${path}`,
      siteName: "AI Export CRM",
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
