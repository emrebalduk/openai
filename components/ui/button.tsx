import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "md";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", ...props }, ref) => {
    const variantClasses =
      variant === "outline"
        ? "border bg-background hover:bg-muted"
        : variant === "ghost"
        ? "bg-transparent hover:bg-muted"
        : "bg-primary text-primary-foreground hover:opacity-90";
    const sizeClasses = size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm";
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium transition-colors",
          variantClasses,
          sizeClasses,
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
