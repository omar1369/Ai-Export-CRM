"use client";

import * as React from "react";
import { captureAppException } from "@/lib/monitoring/error-reporting";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    captureAppException(error, { boundary: "global" });
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F5F3ED] text-[#142A43] flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-[#E1E5E7] bg-white p-8 text-center shadow-sm space-y-4">
          <h1 className="text-xl font-bold">Something went wrong</h1>
          <p className="text-sm text-[#526270]">
            An unexpected application error occurred. You can retry loading the page safely.
          </p>
          {error.digest && (
            <p className="text-xs font-mono text-[#6B7A88]">
              Reference: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D625C]"
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
