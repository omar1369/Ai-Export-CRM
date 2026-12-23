export default function BuyerPortalNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
        <h1 className="text-lg font-bold text-text-primary">
          Portal Link Unavailable or Expired
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          This private buyer link has either expired, been revoked, or does not exist. Please request a new link from your export partner.
        </p>
      </div>
    </div>
  );
}
