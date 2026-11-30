import * as React from "react";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  id?: string;
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  id,
  label,
  description,
  error,
  required,
  className,
  children,
}: FormFieldProps) {
  const generatedId = React.useId();
  const fieldId = id || generatedId;
  const descriptionId = `${fieldId}-desc`;
  const errorId = `${fieldId}-err`;

  return (
    <div className={cn("flex flex-col gap-1.5 w-full text-start", className)}>
      {label && (
        <label
          htmlFor={fieldId}
          className="text-xs font-semibold tracking-wide text-text-primary select-none flex items-center gap-1"
        >
          {label}
          {required && <span className="text-danger" aria-hidden="true">*</span>}
        </label>
      )}
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>, {
            id: fieldId,
            "aria-describedby": error
              ? errorId
              : description
              ? descriptionId
              : undefined,
            "aria-invalid": Boolean(error),
          })
        : children}
      {description && !error && (
        <p id={descriptionId} className="text-xs text-text-secondary">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-danger font-medium" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
