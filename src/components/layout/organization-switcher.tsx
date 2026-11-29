"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { UserOrganizationItem } from "@/lib/services/organization";

interface OrganizationSwitcherProps {
  currentOrgId: string;
  currentOrgName: string;
  organizations?: UserOrganizationItem[];
}

export function OrganizationSwitcher({
  currentOrgId,
  currentOrgName,
  organizations = [],
}: OrganizationSwitcherProps) {
  const router = useRouter();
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

  const handleSwitch = async (targetOrgId: string) => {
    if (targetOrgId === currentOrgId) {
      setIsOpen(false);
      return;
    }

    try {
      await fetch("/api/auth/switch-org", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organization_id: targetOrgId }),
      });
      setIsOpen(false);
      router.refresh();
      window.location.reload();
    } catch {
      // Graceful fallback
    }
  };

  const hasMultiple = organizations.length > 1;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => hasMultiple && setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-control text-xs font-semibold text-text-primary bg-surface hover:bg-surface-muted border border-border transition-colors text-start max-w-[200px] ${
          !hasMultiple ? "cursor-default" : "cursor-pointer"
        }`}
        title={currentOrgName}
        aria-expanded={isOpen}
      >
        <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="truncate flex-1">{currentOrgName}</span>
        {hasMultiple && <ChevronsUpDown className="h-3 w-3 text-text-muted shrink-0" />}
      </button>

      {isOpen && hasMultiple && (
        <div className="absolute inset-inline-start-0 mt-1.5 w-60 rounded-card border border-border bg-surface p-1.5 shadow-subtle z-50 text-start animate-in fade-in-50 zoom-in-95">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
            Switch Organization
          </div>
          <div className="space-y-0.5 mt-1">
            {organizations.map((org) => {
              const isSelected = org.id === currentOrgId;
              return (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => handleSwitch(org.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-control text-xs text-start transition-colors ${
                    isSelected
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-text-primary hover:bg-surface-muted"
                  }`}
                >
                  <span className="truncate flex-1">{org.name}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0 ms-1" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
