import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { resolveBuyerPortalByToken } from "@/lib/services/portal";
import { BuyerPortalView } from "@/components/portal/buyer-portal-view";

export const metadata: Metadata = {
  title: "Private Buyer Portal",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PublicBuyerPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const portal = await resolveBuyerPortalByToken(token);

  if (!portal) {
    notFound();
  }

  return <BuyerPortalView token={token} portal={portal} />;
}
