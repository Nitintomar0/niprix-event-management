import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-cobalt-600 text-white shadow-[var(--shadow-xs)] hover:bg-cobalt-700 active:bg-cobalt-700",
        ink:
          "bg-ink-900 text-white shadow-[var(--shadow-xs)] hover:bg-ink-800 active:bg-ink-950",
        secondary:
          "bg-cobalt-50 text-cobalt-700 border border-cobalt-200 hover:bg-cobalt-100",
        outline:
          "border border-[var(--border-default)] bg-surface text-ink-900 shadow-[var(--shadow-xs)] hover:bg-surface-muted hover:border-[var(--border-strong)]",
        ghost:
          "text-ink-900 hover:bg-surface-muted/85",
        subtle:
          "bg-cobalt-50 text-cobalt-700 hover:bg-cobalt-100",
      },
      size: {
        sm: "h-9 px-3.5 text-xs rounded-md",
        md: "h-10 px-4 py-2",
        lg: "h-11 px-6 text-[15px] rounded-lg",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
