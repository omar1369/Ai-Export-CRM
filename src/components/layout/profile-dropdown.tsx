"use client";

import * as React from "react";
import Link from "next/link";
import { Settings, LogOut, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Role } from "@/lib/auth/authorization";

interface ProfileDropdownProps {
  fullName: string;
  email: string;
  role: Role;
}

export function ProfileDropdown({ fullName, email, role }: ProfileDropdownProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const initials = fullName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase() || "U";

  const roleLabel =
    role === "admin"
      ? "Administrator"
      : role === "manager"
      ? "Trade Manager"
      : "Export Representative";

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } catch {
      window.location.href = "/login";
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1 rounded-pill hover:bg-surface-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="User Profile Menu"
        aria-expanded={isOpen}
      >
        <div className="h-8 w-8 rounded-pill bg-primary/10 border border-border text-primary font-bold text-xs flex items-center justify-center shrink-0">
          {initials}
        </div>
      </button>

      {isOpen && (
        <div className="absolute inset-inline-end-0 mt-2 w-64 rounded-card border border-border bg-surface p-2 shadow-subtle z-50 text-start animate-in fade-in-50 zoom-in-95">
          {/* User Info Header */}
          <div className="px-3 py-2 border-b border-border space-y-1">
            <p className="text-xs font-bold text-text-primary truncate">
              {fullName}
            </p>
            <p className="text-[11px] text-text-muted truncate">
              {email}
            </p>
            <div className="pt-1 flex items-center gap-1.5">
              <Badge variant="outline" className="text-[10px] py-0 px-1.5 flex items-center gap-1">
                <Shield className="h-3 w-3 text-primary" />
                <span>{roleLabel}</span>
              </Badge>
            </div>
          </div>

          {/* Links */}
          <div className="py-1">
            <Link
              href="/app/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 rounded-control text-xs text-text-primary hover:bg-surface-muted transition-colors"
            >
              <Settings className="h-4 w-4 text-text-secondary" />
              <span>Workspace Settings</span>
            </Link>
          </div>

          {/* Sign Out */}
          <div className="pt-1 border-t border-border">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-xs text-danger hover:bg-danger/10 transition-colors text-start"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
