"use client";

import * as React from "react";
import { CheckCircle2, MailX, ShieldCheck } from "lucide-react";
import { BrandPlaceholder } from "@/components/layout/brand-placeholder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type { PublicUnsubscribeInfo } from "@/lib/services/outreach";

interface UnsubscribeViewProps {
  token: string;
  initialInfo: PublicUnsubscribeInfo;
}

export function UnsubscribeView({ token, initialInfo }: UnsubscribeViewProps) {
  const [info, setInfo] = React.useState<PublicUnsubscribeInfo>(initialInfo);
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isUnsubscribed = info.status === "opted_out";

  async function handleConfirmUnsubscribe(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/unsubscribe/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to complete unsubscribe request.");
      }
      setInfo(json.data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm unsubscribe."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F3ED] p-6">
      <div className="mb-6">
        <BrandPlaceholder />
      </div>

      <Card className="w-full max-w-lg border-border bg-white shadow-card">
        <CardHeader className="border-b border-border bg-[#142A43] text-white rounded-t-card">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg font-bold flex items-center gap-2 text-white">
              <ShieldCheck className="h-5 w-5 text-[#168C85]" />
              Communication Preferences
            </CardTitle>
            <Badge variant={isUnsubscribed ? "success" : "warning"}>
              {isUnsubscribed ? "Unsubscribed" : "Active Opt-In"}
            </Badge>
          </div>
          <p className="text-xs text-white/80 mt-1">
            Sender Organization: <strong>{info.organizationName}</strong>
          </p>
        </CardHeader>

        <CardContent className="p-6 space-y-5">
          {isUnsubscribed ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-control border border-success/30 bg-success/10 p-4">
                <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-text-primary">
                    {info.contactDisplayName} has been opted out
                  </p>
                  <p className="text-text-secondary mt-1">
                    All automated outreach sequences from{" "}
                    <strong>{info.organizationName}</strong> are paused for your
                    contact record.
                  </p>
                  {info.revokedAt && (
                    <p className="text-xs text-text-muted mt-2 tabular-nums">
                      Confirmed at: {new Date(info.revokedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmUnsubscribe} className="space-y-4">
              <div className="flex items-start gap-3 rounded-control border border-border bg-surface-subtle p-4">
                <MailX className="h-5 w-5 text-[#D49A4B] shrink-0 mt-0.5" />
                <div className="text-sm text-text-secondary">
                  Confirm opt-out for{" "}
                  <strong className="text-text-primary">
                    {info.contactDisplayName}
                  </strong>{" "}
                  from commercial outreach campaigns sent by{" "}
                  <strong className="text-text-primary">
                    {info.organizationName}
                  </strong>
                  .
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="unsubscribe-reason"
                  className="text-xs font-semibold text-text-secondary"
                >
                  Optional feedback reason
                </label>
                <Textarea
                  id="unsubscribe-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional: e.g. Not sourcing this category currently..."
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-danger">{error}</p>
              )}

              <Button
                type="submit"
                variant="danger"
                disabled={submitting}
                className="w-full"
              >
                {submitting
                  ? "Recording Opt-Out..."
                  : "Confirm One-Click Unsubscribe"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
