import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: {
    template: "%s | AI Export CRM",
    default: "AI Export CRM — Intelligent B2B Export Relationship Platform",
  },
  description:
    "Mobile-first business card capture, grounded AI meeting organization, and sales pipeline tracking for international export teams.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
      </head>
      <body className="min-h-screen bg-canvas text-text-primary antialiased font-sans flex flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
