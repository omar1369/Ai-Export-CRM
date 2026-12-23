import * as React from "react";
import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardDescription } from "@/components/ui/card";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";

export const metadata = {
  title: "404 — Page Not Found",
};

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-canvas">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center mb-6">
        <Link href="/" className="inline-block">
          <BrandPlaceholder />
        </Link>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="border-border bg-surface shadow-subtle text-center">
          <CardHeader>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent">
              <FileQuestion className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Page Not Found
            </h1>
            <CardDescription className="text-text-secondary text-sm">
              The page or resource you requested does not exist or may have been relocated.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-text-muted">
              Status Code: 404 (Not Found). Please check the URL or return home.
            </p>
          </CardContent>
          <CardFooter className="flex justify-center">
            <Link href="/" className={buttonVariants({ className: "gap-2" })}>
              <Home className="h-4 w-4" />
              Back to Home
            </Link>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
