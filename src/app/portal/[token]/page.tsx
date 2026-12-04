import { resolveBuyerPortalByToken } from "@/lib/services/portal";
import { BuyerPortalView } from "@/components/portal/buyer-portal-view";

export const dynamic = "force-dynamic";

export default async function PublicBuyerPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const portal = await resolveBuyerPortalByToken(token);

  if (!portal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3ED] p-6">
        <div className="max-w-md rounded-2xl border border-[#E1E5E7] bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-[#142A43]">
            Portal Link Unavailable or Expired
          </h1>
          <p className="mt-2 text-sm text-[#526270]">
            This buyer transaction portal link has either expired or been revoked by your export partner. Please request a refreshed link.
          </p>
        </div>
      </div>
    );
  }

  return <BuyerPortalView token={token} portal={portal} />;
}
