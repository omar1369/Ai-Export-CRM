import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, startIcon, endIcon, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);
    const isPassword = type === "password";

    const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;

    return (
      <div className="relative flex items-center w-full">
        {startIcon && (
          <div className="absolute inset-inline-start-3 flex items-center pointer-events-none text-text-muted">
            {startIcon}
          </div>
        )}
        <input
          type={resolvedType}
          className={cn(
            "flex h-10 w-full rounded-control border border-input bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
            startIcon && "ps-10",
            (endIcon || isPassword) && "pe-10",
            error && "border-danger focus-visible:ring-danger",
            className
          )}
          ref={ref}
          aria-invalid={error ? "true" : undefined}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            className="absolute inset-inline-end-3 flex items-center text-text-muted hover:text-text-primary focus:outline-none"
            onClick={() => setShowPassword(!showPassword)}
            tabIndex={-1}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        ) : (
          endIcon && (
            <div className="absolute inset-inline-end-3 flex items-center pointer-events-none text-text-muted">
              {endIcon}
            </div>
          )
        )}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };
