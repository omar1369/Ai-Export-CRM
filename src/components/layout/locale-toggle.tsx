"use client";

import * as React from "react";
import { Languages } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";

export function LocaleToggle() {
  const { locale, dict, isUpdating, setLocale } = useLocale();
  const nextLocale = locale === "en" ? "ar" : "en";

  return (
    <button
      type="button"
      disabled={isUpdating}
      onClick={() => void setLocale(nextLocale)}
      aria-label={dict.topbar.switchLanguage}
      title={dict.topbar.switchLanguage}
      className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-surface-subtle px-2.5 text-xs font-semibold text-text-secondary hover:bg-surface-muted hover:text-text-primary transition-colors disabled:opacity-60"
    >
      <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
      <span>{locale === "en" ? "عربي" : "EN"}</span>
    </button>
  );
}
