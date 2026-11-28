"use client";

import * as React from "react";
import { StudioFooter } from "./StudioFooter";
import { StudioHeader } from "./StudioHeader";
import type { StudioMainStep } from "./StudioStepper";

interface StudioShellProps {
  username: string;
  isDark: boolean;
  onToggleTheme: () => void;
  currentStep: StudioMainStep;
  onGoHome: () => void;
  onNavigateStep: (step: StudioMainStep) => void;
  showFooter?: boolean;
  onPublish?: () => void;
  children: React.ReactNode;
}

/** Shared Studio frame with ambient backdrop, unified single-row top bar, and flexible content area. */
export function StudioShell({
  username,
  isDark,
  onToggleTheme,
  currentStep,
  onGoHome,
  onNavigateStep,
  showFooter = false,
  onPublish,
  children,
}: StudioShellProps) {
  return (
    <div
      data-app="studio"
      className="studio-ambient-bg flex min-h-screen flex-col text-[var(--text)]"
    >
      <StudioHeader
        username={username}
        isDark={isDark}
        currentStep={currentStep}
        showRepoGuide={
          currentStep !== "connect" && currentStep !== "repository"
        }
        showPublishCta={currentStep === "customize"}
        onToggleTheme={onToggleTheme}
        onGoHome={onGoHome}
        onNavigateStep={onNavigateStep}
        onOpenRepoGuide={() => onNavigateStep("repository")}
        onPublish={onPublish}
      />

      <main className="min-h-0 flex-1">{children}</main>

      {showFooter && <StudioFooter />}
    </div>
  );
}
