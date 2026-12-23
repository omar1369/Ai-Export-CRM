import type { Metadata } from "next";
import { getPublicUnsubscribeInfo } from "@/lib/services/outreach";
import { UnsubscribeView } from "@/components/outreach/unsubscribe-view";

export const metadata: Metadata = {
  title: "Email Preferences",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PublicUnsubscribePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const info = await getPublicUnsubscribeInfo(token);

  if (!info) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3ED] p-6">
        <div className="max-w-md rounded-2xl border border-[#E1E5E7] bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-[#142A43]">
            Unsubscribe Link Invalid
          </h1>
          <p className="mt-2 text-sm text-[#526270]">
            This opt-out link could not be matched to an active consent record. Please contact the sender organization directly if you wish to update your preferences.
          </p>
        </div>
      </div>
    );
  }

  return <UnsubscribeView token={token} initialInfo={info} />;
}
