"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { Badge } from "@/components/ui/badge";
import { LegalContent, PlatformContentKey, PricingContent } from "@/lib/validation/platform-content";
import { Check, Loader2 } from "lucide-react";

interface PlatformCmsEditorProps {
  initialPricing: PricingContent;
  initialPrivacy: LegalContent;
  initialTerms: LegalContent;
}

export function PlatformCmsEditor({
  initialPricing,
  initialPrivacy,
  initialTerms,
}: PlatformCmsEditorProps) {
  const [selectedKey, setSelectedKey] = React.useState<PlatformContentKey>("pricing");
  const [pricing, setPricing] = React.useState<PricingContent>(initialPricing);
  const [privacy, setPrivacy] = React.useState<LegalContent>(initialPrivacy);
  const [terms, setTerms] = React.useState<LegalContent>(initialTerms);
  const [saving, setSaving] = React.useState(false);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    const payload =
      selectedKey === "pricing"
        ? pricing
        : selectedKey === "privacy"
        ? privacy
        : terms;

    try {
      const res = await fetch("/api/platform/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: selectedKey, content: payload }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to publish content update");
      }

      setSuccessMsg(`Published ${selectedKey} page content successfully.`);
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save content");
    } finally {
      setSaving(false);
    }
  };

  const activeLegal = selectedKey === "privacy" ? privacy : terms;
  const setActiveLegal = selectedKey === "privacy" ? setPrivacy : setTerms;

  return (
    <Card className="p-6 max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h3 className="text-base font-semibold text-text-primary flex items-center gap-2">
            Public Website Content Editor
            <Badge variant="info" className="text-[10px]">Platform Owner Admin</Badge>
          </h3>
          <p className="text-xs text-text-secondary">
            Manage live public content for /pricing, /privacy, and /terms. Regular tenant organizations cannot access or modify these pages.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(["pricing", "privacy", "terms"] as PlatformContentKey[]).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={selectedKey === key ? "default" : "outline"}
              onClick={() => {
                setSelectedKey(key);
                setSuccessMsg(null);
                setErrorMsg(null);
              }}
              className="capitalize"
            >
              /{key}
            </Button>
          ))}
        </div>
      </div>

      {successMsg && (
        <div className="rounded-md bg-success/10 p-3 text-xs text-success flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-md bg-danger/10 p-3 text-xs text-danger">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {selectedKey === "pricing" ? (
          <>
            <div className="grid grid-cols-1 gap-4">
              <FormField label="Headline" required>
                <Input
                  value={pricing.headline}
                  onChange={(e) => setPricing({ ...pricing, headline: e.target.value })}
                />
              </FormField>
              <FormField label="Subheadline" required>
                <Textarea
                  rows={2}
                  value={pricing.subheadline}
                  onChange={(e) => setPricing({ ...pricing, subheadline: e.target.value })}
                />
              </FormField>
              <label className="flex items-center gap-2 text-xs text-text-primary">
                <input
                  type="checkbox"
                  checked={pricing.showGovernanceNotice}
                  onChange={(e) =>
                    setPricing({ ...pricing, showGovernanceNotice: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border"
                />
                <span>Show top pricing governance notice banner</span>
              </label>
              {pricing.showGovernanceNotice && (
                <FormField label="Notice Banner Text">
                  <Textarea
                    rows={2}
                    value={pricing.governanceNoticeBody || ""}
                    onChange={(e) =>
                      setPricing({ ...pricing, governanceNoticeBody: e.target.value })
                    }
                  />
                </FormField>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {pricing.tiers.map((tier, idx) => (
                <div key={tier.id} className="p-4 rounded-card border border-border bg-surface-subtle space-y-3">
                  <div className="text-xs font-bold uppercase text-primary">{tier.id} Tier</div>
                  <FormField label="Plan Name">
                    <Input
                      value={tier.name}
                      onChange={(e) => {
                        const updated = [...pricing.tiers];
                        updated[idx] = { ...tier, name: e.target.value };
                        setPricing({ ...pricing, tiers: updated });
                      }}
                    />
                  </FormField>
                  <FormField label="Displayed Price Label">
                    <Input
                      value={tier.priceLabel}
                      onChange={(e) => {
                        const updated = [...pricing.tiers];
                        updated[idx] = { ...tier, priceLabel: e.target.value };
                        setPricing({ ...pricing, tiers: updated });
                      }}
                    />
                  </FormField>
                  <FormField label="Seat / Volume Subtitle">
                    <Input
                      value={tier.subLabel}
                      onChange={(e) => {
                        const updated = [...pricing.tiers];
                        updated[idx] = { ...tier, subLabel: e.target.value };
                        setPricing({ ...pricing, tiers: updated });
                      }}
                    />
                  </FormField>
                  <FormField label="CTA Button Text">
                    <Input
                      value={tier.ctaLabel}
                      onChange={(e) => {
                        const updated = [...pricing.tiers];
                        updated[idx] = { ...tier, ctaLabel: e.target.value };
                        setPricing({ ...pricing, tiers: updated });
                      }}
                    />
                  </FormField>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Document Title" required>
                <Input
                  value={activeLegal.title}
                  onChange={(e) => setActiveLegal({ ...activeLegal, title: e.target.value })}
                />
              </FormField>
              <FormField label="Version Label" required>
                <Input
                  value={activeLegal.versionLabel}
                  onChange={(e) =>
                    setActiveLegal({ ...activeLegal, versionLabel: e.target.value })
                  }
                />
              </FormField>
            </div>
            <FormField label="Subtitle" required>
              <Textarea
                rows={2}
                value={activeLegal.subtitle}
                onChange={(e) => setActiveLegal({ ...activeLegal, subtitle: e.target.value })}
              />
            </FormField>
            <label className="flex items-center gap-2 text-xs text-text-primary">
              <input
                type="checkbox"
                checked={activeLegal.showDraftNotice}
                onChange={(e) =>
                  setActiveLegal({ ...activeLegal, showDraftNotice: e.target.checked })
                }
                className="h-4 w-4 rounded border-border"
              />
              <span>Display draft/counsel-review notice banner</span>
            </label>

            <div className="space-y-3">
              {activeLegal.sections.map((section, idx) => (
                <div key={idx} className="p-4 rounded-card border border-border bg-surface-subtle space-y-2">
                  <FormField label={`Section ${idx + 1} Heading`}>
                    <Input
                      value={section.heading}
                      onChange={(e) => {
                        const updated = [...activeLegal.sections];
                        updated[idx] = { ...section, heading: e.target.value };
                        setActiveLegal({ ...activeLegal, sections: updated });
                      }}
                    />
                  </FormField>
                  <FormField label="Paragraphs (blank line separates paragraphs)">
                    <Textarea
                      rows={3}
                      value={section.paragraphs.join("\n\n")}
                      onChange={(e) => {
                        const updated = [...activeLegal.sections];
                        updated[idx] = {
                          ...section,
                          paragraphs: e.target.value
                            .split(/\n{2,}/)
                            .map((p) => p.trim())
                            .filter(Boolean),
                        };
                        setActiveLegal({ ...activeLegal, sections: updated });
                      }}
                    />
                  </FormField>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-border">
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 me-2 animate-spin" />}
            Publish /{selectedKey} Changes
          </Button>
        </div>
      </form>
    </Card>
  );
}
