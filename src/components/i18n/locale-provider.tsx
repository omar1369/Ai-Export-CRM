"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dictionary,
  Locale,
  TextDirection,
  getDictionary,
  getTextDirection,
  normalizeLocale,
} from "@/lib/i18n";

interface LocaleContextValue {
  locale: Locale;
  dir: TextDirection;
  dict: Dictionary;
  isUpdating: boolean;
  setLocale: (next: Locale) => Promise<void>;
}

const DEFAULT_VALUE: LocaleContextValue = {
  locale: "en",
  dir: "ltr",
  dict: getDictionary("en"),
  isUpdating: false,
  setLocale: async () => {},
};

const LocaleContext = React.createContext<LocaleContextValue>(DEFAULT_VALUE);

interface LocaleProviderProps {
  initialLocale?: Locale | string | null;
  children: React.ReactNode;
}

export function LocaleProvider({
  initialLocale = "en",
  children,
}: LocaleProviderProps) {
  const router = useRouter();
  const [locale, setLocaleState] = React.useState<Locale>(() =>
    normalizeLocale(initialLocale)
  );
  const [isUpdating, setIsUpdating] = React.useState(false);

  const dir = getTextDirection(locale);
  const dict = React.useMemo(() => getDictionary(locale), [locale]);

  React.useEffect(() => {
    setLocaleState(normalizeLocale(initialLocale));
  }, [initialLocale]);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = React.useCallback(
    async (next: Locale) => {
      const normalized = normalizeLocale(next);
      setLocaleState(normalized);
      document.documentElement.lang = normalized;
      document.documentElement.dir = getTextDirection(normalized);
      setIsUpdating(true);
      try {
        await fetch("/api/settings/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: normalized }),
        });
        router.refresh();
      } catch {
        // Client direction already updated gracefully
      } finally {
        setIsUpdating(false);
      }
    },
    [router]
  );

  return (
    <LocaleContext.Provider
      value={{ locale, dir, dict, isUpdating, setLocale }}
    >
      <div dir={dir} lang={locale} className="contents">
        {children}
      </div>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return React.useContext(LocaleContext);
}
