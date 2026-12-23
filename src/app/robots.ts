import type { MetadataRoute } from "next";

function getBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/features", "/pricing", "/contact", "/privacy", "/terms"],
        disallow: ["/app/", "/api/", "/portal/", "/unsubscribe/", "/design-system/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
