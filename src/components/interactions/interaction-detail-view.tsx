"use client";

import * as React from "react";
import Link from "next/link";
import {
  FileText,
  Clock,
  User,
  Building,
  Tag,
  Edit2,
  Check,
} from "lucide-react";
import { InteractionDetail } from "@/lib/services/interactions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";

interface InteractionDetailViewProps {
  interaction: InteractionDetail;
}

export function InteractionDetailView({ interaction: initialInteraction }: InteractionDetailViewProps) {
  const [interaction, setInteraction] = React.useState<InteractionDetail>(initialInteraction);
  const [isEditingNotes, setIsEditingNotes] = React.useState(false);
  const [editedNotes, setEditedNotes] = React.useState(interaction.originalNotes);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setSaveError(null);

      const res = await fetch(`/api/interactions/${interaction.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ original_notes: editedNotes }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update meeting notes");
      }

      setInteraction((prev) => ({
        ...prev,
        originalNotes: editedNotes,
      }));

      setIsEditingNotes(false);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : "Error saving notes");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Info Card */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="capitalize text-xs">
                {interaction.type.replace("_", " ")}
              </Badge>
              {interaction.exhibitionName && (
                <span className="text-xs font-semibold text-text-primary">
                  {interaction.exhibitionName}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary pt-1">
              {interaction.contactName && (
                <Link
                  href={`/app/contacts/${interaction.contactId}`}
                  className="font-semibold text-text-primary hover:text-primary flex items-center gap-1.5"
                >
                  <User className="h-3.5 w-3.5 text-text-muted" />
                  {interaction.contactName}
                </Link>
              )}
              {interaction.companyName && interaction.companyId && (
                <Link
                  href={`/app/companies/${interaction.companyId}`}
                  className="text-text-secondary hover:text-primary flex items-center gap-1.5"
                >
                  <Building className="h-3.5 w-3.5 text-text-muted" />
                  {interaction.companyName}
                </Link>
              )}
              <span className="flex items-center gap-1 text-text-muted">
                <Clock className="h-3.5 w-3.5" />
                {new Date(interaction.occurredAt).toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Raw Original Notes Card (Strict Evidence Separation) */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Original Meeting Notes (Raw Evidence)
            </h2>
            <p className="text-xs text-text-muted mt-0.5">
              Permanently preserved original words and figures recorded by the employee.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsEditingNotes(!isEditingNotes)}
          >
            <Edit2 className="h-3.5 w-3.5 mr-1.5" />
            {isEditingNotes ? "Cancel" : "Edit Notes"}
          </Button>
        </div>

        {isEditingNotes ? (
          <form onSubmit={handleSaveNotes} className="space-y-4">
            {saveError && (
              <Alert variant="danger">
                <p className="text-xs">{saveError}</p>
              </Alert>
            )}

            <Textarea
              value={editedNotes}
              onChange={(e) => setEditedNotes(e.target.value)}
              className="text-xs font-mono min-h-[140px] p-3 leading-relaxed"
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditingNotes(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="default" size="sm" disabled={isSaving}>
                <Check className="h-4 w-4 mr-1.5" />
                {isSaving ? "Saving..." : "Save Notes"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="bg-surface-muted p-4 rounded-control text-xs text-text-secondary whitespace-pre-wrap font-mono leading-relaxed">
            {interaction.originalNotes}
          </div>
        )}
      </Card>

      {/* AI Summary Card (Kept strictly separate) */}
      {interaction.aiSummary && (
        <Card className="p-6 space-y-2 border-primary/20 bg-primary/5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
            AI Executive Summary
          </h2>
          <p className="text-xs text-text-secondary leading-relaxed">
            {interaction.aiSummary}
          </p>
        </Card>
      )}

      {/* Buyer Requirements Extracted From This Meeting */}
      {interaction.buyerRequirements.length > 0 && (
        <Card className="p-6 space-y-4">
          <h2 className="text-sm font-bold text-text-primary flex items-center gap-2 border-b border-border pb-3">
            <Tag className="h-4 w-4 text-primary" />
            Buyer Requirements Agreed In This Discussion ({interaction.buyerRequirements.length})
          </h2>

          <div className="space-y-3">
            {interaction.buyerRequirements.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-control border border-border bg-surface-muted/20 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-text-primary text-sm">
                    {req.productName}
                  </span>
                  {req.privateLabel && (
                    <Badge variant="secondary" className="text-[10px]">
                      OEM Private Label
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-text-secondary">
                  {req.packaging && (
                    <div>
                      <span className="text-text-muted text-[11px] block">Packaging:</span>
                      {req.packaging}
                    </div>
                  )}
                  {req.quantityValue !== null && (
                    <div>
                      <span className="text-text-muted text-[11px] block">Quantity:</span>
                      {req.quantityValue} {req.quantityUnit}
                    </div>
                  )}
                  {req.targetPriceValue !== null && (
                    <div>
                      <span className="text-text-muted text-[11px] block">Target Price:</span>
                      {req.targetPriceValue} {req.targetPriceCurrency || "USD"}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
