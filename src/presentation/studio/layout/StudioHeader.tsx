"use client";

import { ArrowRight, BookOpen, Check, Moon, Sun } from "lucide-react";
import { cn } from "cn";
import { useWindowScrolled } from "../hooks/useWindowScrolled";
import { BrandLockup } from "../ui/BrandLockup";
import { StudioButton } from "../ui/StudioButton";
import type { StudioMainStep } from "./StudioStepper";

interface StudioHeaderProps {
  username: string;
  isDark: boolean;
  currentStep: StudioMainStep;
  showRepoGuide?: boolean;
  showPublishCta?: boolean;
  onToggleTheme: () => void;
  onGoHome: () => void;
  onNavigateStep: (step: StudioMainStep) => void;
  onOpenRepoGuide: () => void;
  onPublish?: () => void;
}

const HEADER_STEPS: { id: StudioMainStep; label: string; order: number }[] = [
  { id: "connect", label: "Connect", order: 1 },
  { id: "repository", label: "Repository", order: 2 },
  { id: "customize", label: "Customize", order: 3 },
  { id: "publish", label: "Publish", order: 4 },
];

/** Unified 64px top navigation bar combining brand lockup, step pills, theme switch, and primary publish action. */
export function StudioHeader({
  username,
  isDark,
  currentStep,
  showRepoGuide = true,
  showPublishCta = false,
  onToggleTheme,
  onGoHome,
  onNavigateStep,
  onOpenRepoGuide,
  onPublish,
}: StudioHeaderProps) {
  const scrolled = useWindowScrolled(4);
  const trimmedUser = username.trim();
  const hasRealUser =
    Boolean(trimmedUser) && trimmedUser !== "your-username";
  const currentOrder =
    HEADER_STEPS.find((s) => s.id === currentStep)?.order ?? 1;

  return (
    <header
      className={cn(
        "sticky top-0 z-30 h-16 shrink-0 transition-[background-color,box-shadow,border-color] duration-150",
        scrolled
          ? "border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-xl"
          : "bg-transparent"
      )}
    >
      <div className="mx-auto flex h-full max-w-[1840px] items-center justify-between gap-2 px-3 sm:px-5 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {/* Left: Brand + connected handle pill */}
        <div className="flex min-w-0 items-center gap-2.5 md:justify-self-start">
          <BrandLockup
            size="md"
            variant="studio"
            onClick={(event) => {
              event.preventDefault();
              onGoHome();
            }}
          />

          {hasRealUser && (
            <span
              title={`GitHub user @${trimmedUser}`}
              className="studio-mono hidden max-w-[150px] truncate rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[12px] font-medium text-[var(--text-2)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] xl:inline-block"
            >
              @{trimmedUser}
            </span>
          )}
        </div>

        {/* Center: Pill Step Navigation */}
        <nav
          aria-label="Studio progress"
          className="hidden items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 shadow-[0_1px_3px_rgba(15,23,42,0.05)] md:flex md:justify-self-center"
        >
          {HEADER_STEPS.map((step) => {
            const isCompleted = step.order < currentOrder;
            const isCurrent = step.id === currentStep;
            const canNavigate =
              isCompleted ||
              isCurrent ||
              step.id === "customize" ||
              (step.id === "publish" &&
                (hasRealUser || currentStep === "customize"));

            return (
              <button
                key={step.id}
                type="button"
                disabled={!canNavigate}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => canNavigate && onNavigateStep(step.id)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 disabled:cursor-default disabled:opacity-50",
                  isCurrent
                    ? "bg-[var(--primary)] font-semibold text-[var(--on-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.12)]"
                    : isCompleted
                      ? "font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
                      : "font-medium text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                )}
              >
                {isCompleted && !isCurrent && (
                  <span className="flex size-4 items-center justify-center rounded-full bg-[var(--tide-soft)] text-[var(--tide)]">
                    <Check className="size-2.5 stroke-[2.75]" />
                  </span>
                )}
                <span>{step.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mobile compact current-step badge */}
        <div className="flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[12px] font-semibold text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:hidden">
          <span className="studio-mono text-[var(--ember)]">
            {currentOrder}/4
          </span>
          <span>
            {HEADER_STEPS.find((s) => s.id === currentStep)?.label}
          </span>
        </div>

        {/* Right: Repo guide, Theme toggle, Publish CTA */}
        <div className="flex shrink-0 items-center gap-2 md:justify-self-end">
          {showRepoGuide && (
            <StudioButton
              variant="secondary"
              size="sm"
              pill
              onClick={onOpenRepoGuide}
              className="hidden bg-[var(--surface)] lg:inline-flex"
            >
              <BookOpen className="size-3.5" />
              <span>Repo guide</span>
            </StudioButton>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[background-color,border-color,transform] duration-150 hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] active:scale-95"
          >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          {showPublishCta && onPublish && (
            <StudioButton
              variant="primary"
              size="sm"
              pill
              onClick={onPublish}
              className="h-9 px-4 text-[13px] font-semibold"
            >
              <span>Publish</span>
              <ArrowRight className="size-3.5" />
            </StudioButton>
          )}
        </div>
      </div>
    </header>
  );
}
