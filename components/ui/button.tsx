import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost" | "secondary" | "destructive";
  size?: "default" | "sm" | "lg" | "icon";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors cursor-pointer rounded-full",
          variant === "default" || variant === "secondary"
            ? "bg-[#22C55E] text-white hover:bg-green-600 px-6 py-2 text-sm"
            : variant === "outline"
            ? "border-2 border-[#0891B2] text-[#0891B2] hover:bg-[#0891B2] hover:text-white px-6 py-2 text-sm"
            : variant === "destructive"
            ? "bg-red-500 text-white hover:bg-red-600 px-6 py-2 text-sm"
            : "text-[#164E63] hover:bg-gray-100 px-6 py-2 text-sm",
          size === "lg" ? "px-8 py-3 text-base" : size === "sm" ? "px-4 py-1.5 text-xs" : "",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
