"use client";

import * as React from "react";
import { cn } from "cn";

export type StudioButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type StudioButtonSize = "default" | "sm" | "lg" | "icon";

export interface StudioButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StudioButtonVariant;
  size?: StudioButtonSize;
  active?: boolean;
  pill?: boolean;
}

const VARIANT_CLASSES: Record<StudioButtonVariant, string> = {
  primary:
    "bg-[var(--primary)] text-[var(--on-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.12)] hover:bg-[var(--primary-hover)]",
  secondary:
    "border border-[var(--line)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-3)]",
  ghost:
    "bg-transparent text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]",
  danger:
    "bg-[var(--danger-soft)] text-[var(--danger)] hover:opacity-90",
};

const SIZE_CLASSES: Record<StudioButtonSize, string> = {
  default: "min-h-11 h-11 sm:min-h-0 sm:h-9 px-3.5 text-[14px] gap-2",
  sm: "min-h-10 h-10 sm:min-h-0 sm:h-8 px-3 text-[13px] gap-1.5",
  lg: "min-h-11 h-11 sm:min-h-0 sm:h-10 px-4.5 text-[14px] gap-2",
  icon: "size-10 sm:size-9 p-0",
};

/** Tactile surface-stepped button bound to Light and Dark bento tokens. */
export const StudioButton = React.forwardRef<HTMLButtonElement, StudioButtonProps>(
  function StudioButton(
    {
      className,
      variant = "secondary",
      size = "default",
      active = false,
      pill = false,
      type = "button",
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-pressed={active ? true : undefined}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-[color,background-color,border-color,transform,opacity] duration-150 outline-none select-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--text-2)] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
          pill ? "rounded-full" : "rounded-[12px]",
          VARIANT_CLASSES[variant],
          active &&
            variant !== "primary" &&
            "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--text)] hover:bg-[var(--surface-3)]",
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      />
    );
  }
);
