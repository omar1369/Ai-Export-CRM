"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  ThemeMode,
  PaletteName,
  getInitialTheme,
  getInitialPalette,
  applyTheme,
  applyPalette,
} from "@/lib/theme";

interface ThemeContextType {
  theme: ThemeMode;
  palette: PaletteName;
  setTheme: (theme: ThemeMode) => void;
  setPalette: (palette: PaletteName) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  palette: "global-trade-desk",
  setTheme: () => {},
  setPalette: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [palette, setPaletteState] = useState<PaletteName>("global-trade-desk");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initialTheme = getInitialTheme();
    const initialPalette = getInitialPalette();
    setThemeState(initialTheme);
    setPaletteState(initialPalette);
    applyTheme(initialTheme);
    applyPalette(initialPalette);
    setMounted(true);
  }, []);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    applyTheme(newTheme);
  };

  const setPalette = (newPalette: PaletteName) => {
    setPaletteState(newPalette);
    applyPalette(newPalette);
  };

  return (
    <ThemeContext.Provider value={{ theme, palette, setTheme, setPalette }}>
      <div style={{ visibility: mounted ? "visible" : "visible" }}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
