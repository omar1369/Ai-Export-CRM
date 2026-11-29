export type ThemeMode = "light" | "dark" | "system";

export type PaletteName =
  | "neutral"
  | "royal-amethyst"
  | "burgundy-champagne"
  | "graphite-lime";

export interface ThemeState {
  theme: ThemeMode;
  palette: PaletteName;
}

const THEME_STORAGE_KEY = "ai_export_crm_theme";
const PALETTE_STORAGE_KEY = "ai_export_crm_palette";

export function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") {
    return stored;
  }
  return "light";
}

export function getInitialPalette(): PaletteName {
  if (typeof window === "undefined") return "neutral";
  const stored = localStorage.getItem(PALETTE_STORAGE_KEY);
  if (
    stored === "neutral" ||
    stored === "royal-amethyst" ||
    stored === "burgundy-champagne" ||
    stored === "graphite-lime"
  ) {
    return stored;
  }
  return "neutral";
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
  if (palette === "neutral") {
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
