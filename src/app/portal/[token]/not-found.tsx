import { BrandPlaceholder } from "@/components/layout/brand-placeholder";

export default function BuyerPortalNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-sm space-y-4">
        <div className="flex justify-center">
          <BrandPlaceholder />
        </div>
        <div className="space-y-2 border-t border-border pt-4">
          <h1 className="text-lg font-bold text-text-primary">
            Portal Link Unavailable or Expired
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed">
            This private buyer link has either expired, been revoked, or does not exist. Please request a new link from your export partner.
          </p>
        </div>
      </div>
    </div>
  );
}
