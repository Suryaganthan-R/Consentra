"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-control text-sm font-medium whitespace-nowrap select-none transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.02] active:scale-[0.97] data-[pressed=true]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-fg",
        secondary: "border border-line-strong bg-surface text-fg",
        ghost: "text-fg hover:bg-raised",
        danger: "border border-danger/40 text-danger",
      },
      size: { sm: "h-8 px-3", md: "h-10 px-4", lg: "h-12 px-6 text-base", icon: "size-10" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({
  className,
  variant,
  size,
  asChild,
  onKeyDown,
  onKeyUp,
  ...props
}: ButtonProps) {
  // Keyboard activation plays the same press animation as a click.
  const [pressed, setPressed] = useState(false);
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      className={cn(buttonVariants({ variant, size }), className)}
      data-pressed={pressed}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") setPressed(true);
        onKeyDown?.(event);
      }}
      onKeyUp={(event) => {
        setPressed(false);
        onKeyUp?.(event);
      }}
      onBlur={() => setPressed(false)}
      {...(asChild ? {} : { type: "button" as const })}
      {...props}
    />
  );
}
