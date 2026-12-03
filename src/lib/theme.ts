export type ThemeMode = "light" | "dark" | "system";

export type PaletteName =
  | "global-trade-desk"
  | "neutral"
  | "royal-amethyst"
  | "burgundy-champagne"
  | "graphite-lime";

export interface ThemeState {
  theme: ThemeMode;
  palette: PaletteName;
}

const THEME_STORAGE_KEY = "dex_ai_theme";
const PALETTE_STORAGE_KEY = "dex_ai_palette";
const LEGACY_THEME_KEY = "ai_export_crm_theme";
const LEGACY_PALETTE_KEY = "ai_export_crm_palette";

export function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_THEME_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") {
    return stored;
  }
  return "light";
}

export function getInitialPalette(): PaletteName {
  if (typeof window === "undefined") return "global-trade-desk";
  const stored = localStorage.getItem(PALETTE_STORAGE_KEY) || localStorage.getItem(LEGACY_PALETTE_KEY);
  if (
    stored === "global-trade-desk" ||
    stored === "neutral" ||
    stored === "royal-amethyst" ||
    stored === "burgundy-champagne" ||
    stored === "graphite-lime"
  ) {
    return stored === "neutral" ? "global-trade-desk" : stored;
  }
  return "global-trade-desk";
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  if (isDark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore localStorage access failures
  }
}

export function applyPalette(palette: PaletteName): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (palette === "global-trade-desk" || palette === "neutral") {
    root.removeAttribute("data-palette");
  } else {
    root.setAttribute("data-palette", palette);
  }
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Ignore localStorage access failures
  }
}
