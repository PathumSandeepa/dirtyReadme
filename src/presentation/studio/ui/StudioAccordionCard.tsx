"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";

interface StudioAccordionCardProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: React.ReactNode;
}

/** Smooth collapsible surface card for progressive-disclosure inspector controls. */
export function StudioAccordionCard({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  className,
  children,
}: StudioAccordionCardProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const toggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface-2)]/70 transition-colors duration-150",
        className
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={toggle}
        className="flex w-full cursor-pointer items-center justify-between gap-2.5 px-3.5 py-3 text-left transition-colors duration-150 hover:bg-[var(--surface-2)]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {icon && (
            <span className="flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-[var(--surface)] text-[var(--text-2)] shadow-[0_1px_2px_rgba(15,23,42,0.05)] [&_svg]:size-3.5">
              {icon}
            </span>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-semibold text-[var(--text)]">
              {title}
            </span>
            {subtitle && (
              <span className="truncate text-[11px] text-[var(--text-2)]">
                {subtitle}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {badge}
          <ChevronDown
            className={cn(
              "size-4 text-[var(--text-2)] transition-transform duration-200",
              isOpen && "rotate-180"
            )}
          />
        </div>
      </button>

      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-col gap-3.5 border-t border-[var(--line)] bg-[var(--surface)]/75 p-3.5">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
