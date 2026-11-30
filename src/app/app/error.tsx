"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    // Log sanitized error context without leaking secrets or tokens
    console.error("[Workspace Boundary Error]", {
      message: error.message,
      digest: error.digest,
    });
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full border-border bg-surface shadow-subtle text-center">
        <CardHeader>
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
            <AlertCircle className="h-6 w-6" />
          </div>
          <CardTitle className="font-serif text-2xl text-text-primary">
            Unable to Load Workspace View
          </CardTitle>
          <CardDescription className="text-text-secondary text-sm">
            An unexpected error occurred while loading this section of your CRM workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md bg-surface-muted p-3 text-xs text-text-secondary text-left font-mono break-words">
            {error.message || "An unexpected error occurred. Please try again."}
            {error.digest && (
              <span className="block mt-1 text-text-muted">Error Reference: {error.digest}</span>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col sm:flex-row gap-2 justify-center">
          <Button
            variant="outline"
            onClick={() => reset()}
            className="w-full sm:w-auto"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
          <Link href="/app" className="w-full sm:w-auto">
            <Button className="w-full">
              <Home className="h-4 w-4 mr-2" />
              Return to Dashboard
            </Button>
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
