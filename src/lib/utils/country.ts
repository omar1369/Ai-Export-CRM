/**
 * Converts a 2-letter ISO-3166-1 alpha-2 country code into its Unicode flag emoji.
 * Returns an empty string for invalid or missing codes (never throws).
 */
export function countryCodeToFlag(countryCode?: string | null): string {
  if (!countryCode) return "";
  const code = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  const first = 0x1f1e6 + code.charCodeAt(0) - 65;
  const second = 0x1f1e6 + code.charCodeAt(1) - 65;
  return String.fromCodePoint(first, second);
}

/**
 * Formats a country code with its flag emoji (e.g. "DE" -> "🇩🇪 DE").
 */
export function formatCountryWithFlag(countryCode?: string | null): string {
  if (!countryCode) return "—";
  const code = countryCode.trim().toUpperCase();
  const flag = countryCodeToFlag(code);
  return flag ? `${flag} ${code}` : code;
}
