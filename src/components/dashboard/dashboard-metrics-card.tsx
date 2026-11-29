import * as React from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface DashboardMetricsCardProps {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  badgeText?: string;
  badgeVariant?: "default" | "secondary" | "outline" | "success" | "warning" | "danger" | "info";
  href?: string;
  className?: string;
}

export function DashboardMetricsCard({
  label,
  value,
  icon: Icon,
  badgeText,
  badgeVariant = "default",
  href,
  className,
}: DashboardMetricsCardProps) {
  const content = (
    <Card
      className={cn(
        "border-border bg-surface transition-colors duration-fast hover:border-border-strong",
        href && "cursor-pointer hover:shadow-subtle",
        className
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between text-text-secondary mb-2">
          <span className="text-xs font-medium text-text-secondary truncate">{label}</span>
          <div className="h-8 w-8 rounded-control bg-surface-muted flex items-center justify-center shrink-0">
            <Icon className="h-4 w-4 text-text-primary" />
          </div>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl sm:text-3xl font-bold font-sans tracking-tight text-text-primary tabular-nums">
            {value}
          </span>
          {badgeText && (
            <Badge variant={badgeVariant} className="text-[11px] px-1.5 py-0.5 shrink-0">
              {badgeText}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-card">
        {content}
      </Link>
    );
  }

  return content;
}
