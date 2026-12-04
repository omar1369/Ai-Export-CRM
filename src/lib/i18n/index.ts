import enJson from "./en.json";
import arJson from "./ar.json";

export type Locale = "en" | "ar";
export type TextDirection = "ltr" | "rtl";
export type Dictionary = typeof enJson;

// Compile-time strict key parity check: arJson must match every key in enJson.
const enDict: Dictionary = enJson;
const arDict: Dictionary = arJson;

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: enDict,
  ar: arDict,
};

export const LOCALE_COOKIE_NAME = "dex_locale";

export function normalizeLocale(raw?: string | null): Locale {
  if (raw === "ar") return "ar";
  return "en";
}

export function getTextDirection(locale: Locale): TextDirection {
  return locale === "ar" ? "rtl" : "ltr";
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[normalizeLocale(locale)];
}

/**
 * Formats a number in clean Latin digits with locale-aware grouping (`tabular-nums` safe),
 * using explicit Arabic or English Intl formatting.
 */
export function formatLocalizedNumber(
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions
): string {
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
  return new Intl.NumberFormat(intlLocale, options).format(value);
}

export function formatLocalizedCurrency(
  value: number,
  currencyCode: string,
  locale: Locale
): string {
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: (currencyCode || "USD").toUpperCase(),
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatLocalizedDate(
  isoOrDate: string | Date,
  locale: Locale,
  timeZone?: string
): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return String(isoOrDate);
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: timeZone || "UTC",
  }).format(date);
}
