"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  Code2,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Layers,
  LayoutTemplate,
  Link2,
  Maximize2,
  Moon,
  PanelLeftClose,
  Plus,
  Sparkles,
  Sun,
  Terminal,
} from "lucide-react";
import { cn } from "cn";
import type { CreatureConfig } from "@/domain/creature/entities";
import {
  getCreatureMeta,
  getEvolutionStage,
} from "@/domain/creature/services";
import type {
  ReadmeConfig,
  ReadmeSectionId,
} from "@/domain/profile/entities";
import { extractHeaderFromMarkdown } from "@/domain/profile/headerSync";
import { PROFILE_EDITOR_TEMPLATES } from "@/domain/profile/markdownRichText";
import { normalizeSectionOrder } from "@/domain/profile/readmeService";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StudioAccordionCard } from "../../studio/ui/StudioAccordionCard";
import { StudioButton } from "../../studio/ui/StudioButton";
import { StudioConfirmDialog } from "../../studio/ui/StudioDialog";
import type { ReadmeZoomMode } from "../../studio/ui/ScaledReadmeViewport";
import { StudioSegmentedControl } from "../../studio/ui/StudioSegmentedControl";
import { DynamicValuesList } from "./DynamicValuesList";
import type { LeftRailTab } from "./EditorLeftRail";
import { InsertPalette, type InsertBlockAction } from "./InsertPalette";
import { type CustomizePartId, sectionIdToPartId } from "./customizeTypes";
import type { CanvasWidthMode } from "./ViewOptionsPopover";

export interface LeftSidebarSharedProps {
  activeRailTab: LeftRailTab;
  onChangeRailTab: (tab: LeftRailTab) => void;
  activePart: CustomizePartId;
  onSelectPart: (part: CustomizePartId) => void;
  creatureConfig: CreatureConfig;
  readmeConfig: ReadmeConfig;
  onInsertBlock: (action: InsertBlockAction) => void;
  onInsertEmoji: (emoji: string) => void;
  onInsertSnippet: (snippetId: "status" | "roadmap" | "visitors") => void;
  onOpenTemplates: () => void;
  onInsertToken: (token: string) => void;
  onReorderSections: (fromIdx: number, toIdx: number) => void;
  onAddSection: (sectionId: ReadmeSectionId) => void;
  onToggleSectionVisibility: (
    sectionId: ReadmeSectionId,
    visible: boolean
  ) => void;
  onStartFromScratch: () => void;
  onRestoreStarter: () => void;
  // View & Canvas Controls
  viewMode: "visual" | "markdown";
  onViewModeChange: (mode: "visual" | "markdown") => void;
  githubTheme: "light" | "dark";
  onGithubThemeChange: (theme: "light" | "dark") => void;
  zoomMode: ReadmeZoomMode;
  onZoomModeChange: (zoom: ReadmeZoomMode) => void;
  zoomPct: number;
  widthMode: CanvasWidthMode;
  onWidthModeChange: (width: CanvasWidthMode) => void;
  showSidebar: boolean;
  onShowSidebarChange: (show: boolean) => void;
  copied: boolean;
  onCopyMarkdown: () => void;
  onOpenFullscreen: () => void;
}

interface ReadmeMapSidebarProps extends LeftSidebarSharedProps {
  open: boolean;
  onClose: () => void;
}

const SECTION_META: Record<
  ReadmeSectionId,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  intro: { label: "Header & About", icon: FileText },
  stack: { label: "Tech Stack", icon: Layers },
  links: { label: "Social Links", icon: Link2 },
  creature: { label: "Banner & Creature", icon: Sparkles },
  stats: { label: "Activity Stats", icon: BarChart3 },
  terminal: { label: "Terminal Card", icon: Terminal },
};

function isSectionVisible(
  id: ReadmeSectionId,
  readmeConfig: ReadmeConfig
): boolean {
  switch (id) {
    case "intro":
      return readmeConfig.showIntroSection !== false;
    case "stack":
      return readmeConfig.stackCards.some((c) => c.visible !== false);
    case "links":
      return readmeConfig.showLinksRow !== false;
    case "creature":
      return readmeConfig.showCreatureBanner !== false;
    case "stats":
      return Boolean(readmeConfig.includeStatsTable);
    case "terminal":
      return Boolean(readmeConfig.terminalCard?.enabled);
  }
}

function getSectionStatus(
  id: ReadmeSectionId,
  creatureConfig: CreatureConfig,
  readmeConfig: ReadmeConfig
): string {
  switch (id) {
    case "intro": {
      if (readmeConfig.showIntroSection === false) return "Hidden";
      const trimmed = readmeConfig.advancedProfileMarkdown.trim();
      if (!trimmed) return "Blank intro";
      const header = extractHeaderFromMarkdown(trimmed);
      const words = trimmed.split(/\s+/).length;
      return header.title ? `${words} words` : `${words} words`;
    }
    case "stack": {
      const visibleCards = readmeConfig.stackCards.filter(
        (c) => c.visible !== false
      );
      if (visibleCards.length === 0) return "Hidden";
      const badgeCount = visibleCards.reduce(
        (sum, c) => sum + c.badgeIds.length,
        0
      );
      return `${visibleCards.length} groups · ${badgeCount} badges`;
    }
    case "links": {
      if (readmeConfig.showLinksRow === false) return "Hidden";
      const linkCount = readmeConfig.actionLinks.filter(
        (l) => l.enabled && l.label.trim()
      ).length;
      return `${linkCount} active`;
    }
    case "creature": {
      if (readmeConfig.showCreatureBanner === false) return "Hidden";
      if (readmeConfig.bannerSource === "custom-image") {
        return readmeConfig.customBannerImagePath
          ? "Custom WebP"
          : "Pick custom image";
      }
      const meta = getCreatureMeta(creatureConfig.creature);
      const shortName = meta.id === "jellyfish" ? "Jellyfish" : "Tulkun";
      if (creatureConfig.windowMode === "all-time") {
        return `${shortName} · All time`;
      }
      const stage = getEvolutionStage(creatureConfig.commits);
      return `${shortName} · Stage ${stage.stage}`;
    }
    case "stats":
      return readmeConfig.includeStatsTable ? "Visible" : "Hidden";
    case "terminal": {
      const tc = readmeConfig.terminalCard;
      if (!tc?.enabled) return "Hidden";
      const side = tc.mediaSide === "right" ? "Right" : "Left";
      const kind =
        tc.mediaSource === "creature"
          ? "Creature"
          : tc.imageStyle === "original"
            ? "Photo"
            : "ASCII";
      return `${side} · ${kind}`;
    }
  }
}

export function LeftSidebarContent({
  activeRailTab,
  onChangeRailTab,
  activePart,
  onSelectPart,
  creatureConfig,
  readmeConfig,
  onInsertBlock,
  onInsertEmoji,
  onInsertSnippet,
  onOpenTemplates,
  onInsertToken,
  onReorderSections,
  onAddSection,
  onToggleSectionVisibility,
  onStartFromScratch,
  onRestoreStarter,
  viewMode,
  onViewModeChange,
  githubTheme,
  onGithubThemeChange,
  zoomMode,
  onZoomModeChange,
  zoomPct,
  widthMode,
  onWidthModeChange,
  showSidebar,
  onShowSidebarChange,
  copied,
  onCopyMarkdown,
  onOpenFullscreen,
}: LeftSidebarSharedProps) {
  const [confirmScratchOpen, setConfirmScratchOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const sectionOrder = normalizeSectionOrder(readmeConfig.sectionOrder);
  const hasAnyVisibleSection = sectionOrder.some((id) =>
    isSectionVisible(id, readmeConfig)
  );

  const handleScratchClick = () => {
    if (
      hasAnyVisibleSection ||
      readmeConfig.advancedProfileMarkdown.trim().length > 0
    ) {
      setConfirmScratchOpen(true);
    } else {
      onStartFromScratch();
    }
  };

  return (
    <TooltipProvider delay={140}>
      <div className="flex flex-col gap-3.5">
        {/* Mobile/Drawer sub-tab switcher so drawers get all 3 panels smoothly */}
        <div className="min-[1280px]:hidden">
          <StudioSegmentedControl<LeftRailTab>
            ariaLabel="Left tools tab"
            size="sm"
            value={activeRailTab}
            onChange={onChangeRailTab}
            options={[
              { value: "sections", label: "Sections" },
              { value: "blocks", label: "Blocks" },
              { value: "view", label: "View" },
            ]}
          />
        </div>

        {/* 1. SECTIONS PANEL */}
        {activeRailTab === "sections" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] leading-4 text-[var(--text-2)]">
                Drag to reorder sections or toggle visibility one by one.
              </p>
            </div>

            {/* Start from scratch / Restore starter bar */}
            <div className="grid grid-cols-2 gap-1.5">
              <StudioButton
                variant="secondary"
                size="sm"
                onClick={handleScratchClick}
                className="justify-center text-[12px]"
              >
                <Eraser className="size-3.5" />
                <span>Start blank</span>
              </StudioButton>
              <StudioButton
                variant="secondary"
                size="sm"
                onClick={onOpenTemplates}
                className="justify-center text-[12px]"
              >
                <LayoutTemplate className="size-3.5" />
                <span>Templates ({PROFILE_EDITOR_TEMPLATES.length})</span>
              </StudioButton>
            </div>

            {!hasAnyVisibleSection && (
              <div className="flex flex-col gap-2 rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-2)]/60 p-3 text-center">
                <span className="text-[12px] font-medium text-[var(--text)]">
                  Canvas is blank
                </span>
                <span className="text-[11px] text-[var(--text-2)]">
                  Turn on any section below to build step by step, or restore a starter.
                </span>
                <StudioButton
                  variant="primary"
                  size="sm"
                  onClick={onRestoreStarter}
                  className="mx-auto mt-0.5 text-[12px]"
                >
                  <Sparkles className="size-3.5" />
                  <span>Load starter</span>
                </StudioButton>
              </div>
            )}

            {/* Draggable Section Outline List */}
            <div className="flex flex-col gap-1.5">
              {sectionOrder.map((secId, idx) => {
                const meta = SECTION_META[secId];
                const Icon = meta.icon;
                const visible = isSectionVisible(secId, readmeConfig);
                const status = getSectionStatus(
                  secId,
                  creatureConfig,
                  readmeConfig
                );
                const mappedPart = sectionIdToPartId(secId);
                const isActive =
                  secId === "intro"
                    ? activePart === "header" || activePart === "about"
                    : activePart === mappedPart;
                const isDropTarget =
                  dragIndex !== null &&
                  dragOverIndex === idx &&
                  dragIndex !== idx;

                return (
                  <div
                    key={secId}
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(idx);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", secId);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIndex !== idx) setDragOverIndex(idx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== idx) {
                        onReorderSections(dragIndex, idx);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={cn(
                      "group relative flex items-center gap-2 rounded-[14px] border px-2.5 py-2 transition-[background-color,border-color,opacity] duration-150",
                      isActive && visible
                        ? "border-[var(--text-3)]/40 bg-[var(--surface-2)]"
                        : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]/60",
                      !visible && "opacity-65",
                      isDropTarget && "ring-2 ring-[var(--ember)]"
                    )}
                  >
                    <span
                      title="Drag to reorder"
                      className="flex size-6 shrink-0 cursor-grab items-center justify-center rounded-[6px] text-[var(--text-3)] hover:bg-[var(--surface-3)] hover:text-[var(--text)] active:cursor-grabbing"
                    >
                      <GripVertical className="size-3.5" />
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        if (!visible) {
                          onAddSection(secId);
                        }
                        onSelectPart(mappedPart);
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                    >
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-[9px]",
                          isActive && visible
                            ? "bg-[var(--primary)] text-[var(--on-primary)]"
                            : "bg-[var(--surface-2)] text-[var(--text-2)]"
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[13px] font-semibold text-[var(--text)]">
                          {meta.label}
                        </span>
                        <span className="truncate text-[11px] text-[var(--text-2)]">
                          {status}
                        </span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderSections(idx, idx - 1)}
                        aria-label={`Move ${meta.label} up`}
                        className="hidden size-6 cursor-pointer items-center justify-center rounded-[6px] text-[var(--text-3)] group-hover:flex hover:bg-[var(--surface-3)] hover:text-[var(--text)] disabled:opacity-25"
                      >
                        <ArrowUp className="size-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sectionOrder.length - 1}
                        onClick={() => onReorderSections(idx, idx + 1)}
                        aria-label={`Move ${meta.label} down`}
                        className="hidden size-6 cursor-pointer items-center justify-center rounded-[6px] text-[var(--text-3)] group-hover:flex hover:bg-[var(--surface-3)] hover:text-[var(--text)] disabled:opacity-25"
                      >
                        <ArrowDown className="size-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleSectionVisibility(secId, !visible)
                        }
                        aria-label={
                          visible
                            ? `Hide ${meta.label}`
                            : `Add ${meta.label}`
                        }
                        title={visible ? "Hide section" : "Add to README"}
                        className={cn(
                          "flex size-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors",
                          visible
                            ? "text-[var(--tide)] hover:bg-[var(--tide-soft)]"
                            : "bg-[var(--surface-2)] text-[var(--text-2)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]"
                        )}
                      >
                        {visible ? (
                          <Eye className="size-3.5" />
                        ) : (
                          <Plus className="size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Header vs About switcher when Intro is active */}
            {isSectionVisible("intro", readmeConfig) && (
              <div className="rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/60 p-2.5">
                <div className="mb-1.5 text-[11px] font-semibold text-[var(--text-2)]">
                  Intro editor focus
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectPart("header")}
                    className={cn(
                      "h-8 cursor-pointer rounded-[9px] text-[12px] font-medium transition-colors",
                      activePart === "header"
                        ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--segment-active-shadow)]"
                        : "text-[var(--text-2)] hover:text-[var(--text)]"
                    )}
                  >
                    Header & Role
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPart("about")}
                    className={cn(
                      "h-8 cursor-pointer rounded-[9px] text-[12px] font-medium transition-colors",
                      activePart === "about"
                        ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--segment-active-shadow)]"
                        : "text-[var(--text-2)] hover:text-[var(--text)]"
                    )}
                  >
                    About & Snippets
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. BLOCKS & TOKENS PANEL */}
        {activeRailTab === "blocks" && (
          <div className="flex flex-col gap-3.5">
            <InsertPalette
              onInsertBlock={onInsertBlock}
              onInsertEmoji={onInsertEmoji}
              onInsertSnippet={onInsertSnippet}
            />

            <StudioAccordionCard
              title="Dynamic tokens"
              subtitle="Auto-updated GitHub values"
              defaultOpen={false}
            >
              <DynamicValuesList
                creatureConfig={creatureConfig}
                onInsertToken={onInsertToken}
              />
            </StudioAccordionCard>
          </div>
        )}

        {/* 3. VIEW & CANVAS CONTROLS PANEL */}
        {activeRailTab === "view" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--text-2)]">
                Editor mode
              </span>
              <StudioSegmentedControl<"visual" | "markdown">
                ariaLabel="Editor view mode"
                size="sm"
                value={viewMode}
                onChange={onViewModeChange}
                options={[
                  { value: "visual", label: "Visual", icon: <Eye /> },
                  { value: "markdown", label: "Markdown", icon: <Code2 /> },
                ]}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--text-2)]">
                GitHub preview surface
              </span>
              <StudioSegmentedControl<"light" | "dark">
                ariaLabel="GitHub preview theme"
                size="sm"
                value={githubTheme}
                onChange={onGithubThemeChange}
                options={[
                  { value: "light", label: "GitHub Light", icon: <Sun /> },
                  { value: "dark", label: "GitHub Dark", icon: <Moon /> },
                ]}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--text-2)]">
                Canvas width
              </span>
              <StudioSegmentedControl<CanvasWidthMode>
                ariaLabel="Canvas width"
                size="sm"
                value={widthMode}
                onChange={onWidthModeChange}
                options={[
                  { value: "github-848", label: "GitHub 848px" },
                  { value: "fit-pane", label: "Fluid" },
                ]}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--text-2)]">
                Canvas zoom
              </span>
              <StudioSegmentedControl<ReadmeZoomMode>
                ariaLabel="Canvas zoom"
                size="sm"
                value={zoomMode}
                onChange={onZoomModeChange}
                options={[
                  { value: "fit", label: `Fit ${zoomPct}%` },
                  { value: "100", label: "100%" },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/75 px-3.5 py-2.5">
              <label
                htmlFor="left-view-profile-sidebar"
                className="cursor-pointer text-[13px] font-medium text-[var(--text)]"
              >
                GitHub profile sidebar
              </label>
              <Switch
                id="left-view-profile-sidebar"
                size="sm"
                checked={showSidebar}
                onCheckedChange={(v) => onShowSidebarChange(Boolean(v))}
              />
            </div>

            <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-3">
              <StudioButton
                variant="secondary"
                size="sm"
                onClick={onCopyMarkdown}
                className="w-full justify-start"
              >
                {copied ? (
                  <Check className="text-[var(--tide)]" />
                ) : (
                  <Copy />
                )}
                <span>{copied ? "Copied markdown" : "Copy markdown"}</span>
              </StudioButton>

              <StudioButton
                variant="secondary"
                size="sm"
                onClick={onOpenFullscreen}
                className="w-full justify-start"
              >
                <Maximize2 />
                <span>Open fullscreen preview</span>
              </StudioButton>

              <StudioButton
                variant="ghost"
                size="sm"
                onClick={handleScratchClick}
                className="w-full justify-start text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
              >
                <EyeOff />
                <span>Clear & start from scratch</span>
              </StudioButton>
            </div>
          </div>
        )}
      </div>

      <StudioConfirmDialog
        open={confirmScratchOpen}
        onOpenChange={setConfirmScratchOpen}
        title="Start from a blank README?"
        description="This hides all current sections so you can build one by one. You can undo right away."
        confirmLabel="Start blank"
        cancelLabel="Cancel"
        destructive
        onConfirm={onStartFromScratch}
      />
    </TooltipProvider>
  );
}

const RAIL_TITLES: Record<LeftRailTab, string> = {
  sections: "Sections",
  blocks: "Blocks & tokens",
  view: "Canvas & view",
};

/** Collapsible desktop floating left panel paired with EditorLeftRail. */
export function ReadmeMapSidebar({
  open,
  onClose,
  ...rest
}: ReadmeMapSidebarProps) {
  if (!open) return null;

  return (
    <aside
      aria-label={RAIL_TITLES[rest.activeRailTab]}
      className="studio-fade-slide hidden h-full w-[288px] shrink-0 flex-col overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)] min-[1280px]:flex min-[1536px]:w-[312px]"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-4">
        <span className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--text)]">
          {RAIL_TITLES[rest.activeRailTab]}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse left panel ([)"
          title="Collapse panel ([)"
          className="flex size-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
        >
          <PanelLeftClose className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <LeftSidebarContent {...rest} />
      </div>
    </aside>
  );
}
