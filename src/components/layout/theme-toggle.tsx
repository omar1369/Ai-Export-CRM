"use client";

import * as React from "react";
import { Sun, Moon, Palette } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { PaletteName } from "@/lib/theme";

export function ThemeToggle() {
  const { theme, setTheme, palette, setPalette } = useTheme();

  return (
    <div className="flex items-center gap-1.5">
      {/* Light / Dark Mode Toggle Button */}
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 text-text-secondary hover:text-text-primary"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        title={`Current mode: ${theme}`}
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </Button>

      {/* Palette Preview Selector Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-text-secondary hover:text-text-primary"
            aria-label="Select design palette preview"
            title="Design Palette Switch Point"
          >
            <Palette className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Palette Switch Point
          </div>
          <DropdownMenuItem onClick={() => setPalette("neutral")}>
            <span className="flex items-center justify-between w-full">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2B303A]" />
                Neutral (Active)
              </span>
              {palette === "neutral" && <span className="text-[10px] font-bold">✓</span>}
            </span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div className="px-2.5 py-1 text-[10px] text-text-muted">
            Candidate Previews (Pending Approval):
          </div>
          <DropdownMenuItem onClick={() => setPalette("royal-amethyst" as PaletteName)}>
            <span className="flex items-center justify-between w-full">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#7C3AED]" />
                Royal Amethyst
              </span>
              {palette === "royal-amethyst" && <span className="text-[10px] font-bold">✓</span>}
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPalette("burgundy-champagne" as PaletteName)}>
            <span className="flex items-center justify-between w-full">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#881337]" />
                Burgundy & Champagne
              </span>
              {palette === "burgundy-champagne" && <span className="text-[10px] font-bold">✓</span>}
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPalette("graphite-lime" as PaletteName)}>
            <span className="flex items-center justify-between w-full">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#84CC16]" />
                Graphite & Electric Lime
              </span>
              {palette === "graphite-lime" && <span className="text-[10px] font-bold">✓</span>}
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
