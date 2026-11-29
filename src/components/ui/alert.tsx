import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Info, CheckCircle2, AlertTriangle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative w-full rounded-card border p-4 text-start [&>svg~*]:ps-7 [&>svg]:absolute [&>svg]:inset-inline-start-4 [&>svg]:top-4",
  {
    variants: {
      variant: {
        default: "bg-surface-subtle border-border text-text-primary [&>svg]:text-text-secondary",
        info: "bg-info/10 border-info/30 text-text-primary [&>svg]:text-info",
        success: "bg-success/10 border-success/30 text-text-primary [&>svg]:text-success",
        warning: "bg-warning/10 border-warning/30 text-text-primary [&>svg]:text-warning",
        danger: "bg-danger/10 border-danger/30 text-text-primary [&>svg]:text-danger",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

const iconMap = {
  default: Info,
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
};

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
}

export function Alert({
  className,
  variant = "default",
  title,
  children,
  ...props
}: AlertProps) {
  const IconComponent = iconMap[variant || "default"];

  return (
    <div
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <IconComponent className="h-5 w-5" aria-hidden="true" />
      {title && (
        <h5 className="mb-1 text-sm font-semibold leading-none tracking-tight">
          {title}
        </h5>
      )}
      <div className="text-xs text-text-secondary leading-relaxed">{children}</div>
    </div>
  );
}

export function AlertTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h5
      className={cn("mb-1 text-sm font-semibold leading-none tracking-tight", className)}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <div
      className={cn("text-xs text-text-secondary leading-relaxed", className)}
      {...props}
    />
  );
}
