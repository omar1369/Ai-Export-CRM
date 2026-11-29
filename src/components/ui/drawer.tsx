"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  position?: "left" | "right" | "bottom";
  children: React.ReactNode;
}

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  position = "right",
  children,
}: DrawerProps) {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    if (open) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  const positionClasses = {
    right: "inset-y-0 inset-inline-end-0 w-full max-w-md border-s",
    left: "inset-y-0 inset-inline-start-0 w-full max-w-md border-e",
    bottom: "inset-x-0 bottom-0 max-h-[85vh] rounded-t-panel border-t",
  };

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Drawer Content */}
      <div
        className={cn(
          "fixed z-50 flex flex-col bg-surface p-6 shadow-modal duration-standard animate-in border-border text-start overflow-y-auto",
          positionClasses[position]
        )}
      >
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div>
            {title && (
              <h2 className="text-base font-semibold text-text-primary">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs text-text-secondary mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-button p-1 text-text-muted hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="py-4 flex-1">{children}</div>
      </div>
    </div>
  );
}
