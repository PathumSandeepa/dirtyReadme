"use client";

import { ArrowRight, PanelRightClose, PanelRightOpen } from "lucide-react";
import { cn } from "cn";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { StudioButton } from "../../studio/ui/StudioButton";
import { StudioSegmentedControl } from "../../studio/ui/StudioSegmentedControl";
import { CUSTOMIZE_PARTS, type CustomizePartId } from "./customizeTypes";

export type RightSidebarTab = "part" | "format" | "page";

export function getNextPartId(current: CustomizePartId): CustomizePartId | null {
  const idx = CUSTOMIZE_PARTS.findIndex((p) => p.id === current);
  if (idx === -1 || idx >= CUSTOMIZE_PARTS.length - 1) return null;
  return CUSTOMIZE_PARTS[idx + 1].id;
}

export function getPartMeta(id: CustomizePartId) {
  return CUSTOMIZE_PARTS.find((p) => p.id === id) ?? CUSTOMIZE_PARTS[0];
}

interface RightSidebarContentProps {
  activeTab: RightSidebarTab;
  onTabChange: (tab: RightSidebarTab) => void;
  activePart: CustomizePartId;
  onAdvancePart: () => void;
  partContent: React.ReactNode;
  formatContent: React.ReactNode;
  pageContent: React.ReactNode;
  onCollapse?: () => void;
}

export function RightSidebarContent({
  activeTab,
  onTabChange,
  activePart,
  onAdvancePart,
  partContent,
  formatContent,
  pageContent,
  onCollapse,
}: RightSidebarContentProps) {
  const meta = getPartMeta(activePart);
  const isTerminal = activePart === "terminal";
  const effectiveTab: RightSidebarTab =
    isTerminal && activeTab === "format" ? "part" : activeTab;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
        <div className="min-w-0 flex-1">
          <StudioSegmentedControl<RightSidebarTab>
            ariaLabel="Inspector tab"
            size="sm"
            value={effectiveTab}
            onChange={onTabChange}
            options={
              isTerminal
                ? [
                    { value: "part", label: "Edit" },
                    { value: "page", label: "Page" },
                  ]
                : [
                    { value: "part", label: "Edit" },
                    { value: "format", label: "Format" },
                    { value: "page", label: "Page" },
                  ]
            }
          />
        </div>

        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse inspector (])"
            title="Collapse inspector (])"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
          >
            <PanelRightClose className="size-4" />
          </button>
        )}
      </div>

      {effectiveTab === "part" && (
        <div className="shrink-0 px-5 pt-4 pb-2">
          <h2 className="text-[16px] leading-6 font-semibold tracking-[-0.02em] text-[var(--text)]">
            {meta.label}
          </h2>
          <p className="mt-0.5 text-[12px] leading-4 text-[var(--text-2)]">
            {meta.description}
          </p>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        {effectiveTab === "part" && partContent}
        {effectiveTab === "format" && formatContent}
        {effectiveTab === "page" && pageContent}
      </div>

      {effectiveTab === "part" && (
        <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface-2)]/60 px-5 py-3.5">
          <StudioButton
            variant="primary"
            pill
            className="w-full justify-between"
            onClick={onAdvancePart}
          >
            <span>{meta.nextLabel}</span>
            <ArrowRight />
          </StudioButton>
        </div>
      )}
    </div>
  );
}

interface InspectorPanelProps extends RightSidebarContentProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

/** Collapsible desktop floating inspector card on viewports >= 1280px (shortcut "]"). */
export function InspectorPanel({
  collapsed,
  onToggleCollapsed,
  ...rest
}: InspectorPanelProps) {
  return (
    <TooltipProvider delay={120}>
      <aside
        aria-label="Inspector"
        className={cn(
          "hidden h-full shrink-0 flex-col transition-[width] duration-200 min-[1280px]:flex",
          collapsed
            ? "w-[56px] items-center rounded-[24px] border border-[var(--line)] bg-[var(--surface)] py-3 shadow-[var(--shadow-card)]"
            : "w-[336px] overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)] min-[1536px]:w-[368px]"
        )}
      >
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={onToggleCollapsed}
                  aria-label="Expand inspector (])"
                  className="flex size-10 cursor-pointer items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text)] transition-colors duration-150 hover:bg-[var(--surface-3)]"
                />
              }
            >
              <PanelRightOpen className="size-4" />
            </TooltipTrigger>
            <TooltipContent
              data-app="studio"
              side="left"
              className="border-0 bg-[var(--text)] text-[var(--bg)] shadow-[var(--shadow-float)]"
            >
              Expand inspector (])
            </TooltipContent>
          </Tooltip>
        ) : (
          <RightSidebarContent {...rest} onCollapse={onToggleCollapsed} />
        )}
      </aside>
    </TooltipProvider>
  );
}
