import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
  isCurrent?: boolean;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center text-xs", className)}>
      <ol className="flex items-center flex-wrap gap-1.5 text-text-secondary">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isCurrent = item.isCurrent || isLast;

          return (
            <React.Fragment key={`${item.label}-${index}`}>
              <li className="inline-flex items-center">
                {isCurrent || !item.href ? (
                  <span
                    className={cn(
                      "font-medium",
                      isCurrent ? "text-text-primary font-semibold" : "text-text-muted"
                    )}
                    aria-current={isCurrent ? "page" : undefined}
                  >
                    {item.label}
                  </span>
                ) : (
                  <a
                    href={item.href}
                    className="hover:text-text-primary transition-colors duration-fast"
                  >
                    {item.label}
                  </a>
                )}
              </li>
              {!isLast && (
                <li className="text-text-muted inline-flex items-center pointer-events-none" aria-hidden="true">
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
