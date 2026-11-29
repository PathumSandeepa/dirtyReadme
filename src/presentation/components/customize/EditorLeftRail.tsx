"use client";

import {
  Check,
  Code2,
  Copy,
  Eye,
  Layers,
  LayoutTemplate,
  Maximize2,
  Moon,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sun,
  Undo2,
} from "lucide-react";
import { cn } from "cn";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type LeftRailTab = "sections" | "blocks" | "view";

interface EditorLeftRailProps {
  activeTab: LeftRailTab;
  panelOpen: boolean;
  onSelectTab: (tab: LeftRailTab) => void;
  onOpenTemplates: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  viewMode: "visual" | "markdown";
  onToggleViewMode: () => void;
  githubTheme: "light" | "dark";
  onToggleGithubTheme: () => void;
  copied: boolean;
  onCopyMarkdown: () => void;
  onOpenFullscreen: () => void;
}

function RailButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            disabled={disabled}
            aria-label={label}
            aria-pressed={active || undefined}
            onClick={onClick}
            className={cn(
              "flex size-10 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,transform,box-shadow] duration-150 outline-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-4",
              active
                ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-[0_2px_8px_rgba(15,23,42,0.16)]"
                : "text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        data-app="studio"
        side="right"
        className="border-0 bg-[var(--text)] text-[var(--bg)] shadow-[var(--shadow-float)]"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** Far-left vertical floating icon rail housing panel switchers and quick editor actions. */
export function EditorLeftRail({
  activeTab,
  panelOpen,
  onSelectTab,
  onOpenTemplates,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  viewMode,
  onToggleViewMode,
  githubTheme,
  onToggleGithubTheme,
  copied,
  onCopyMarkdown,
  onOpenFullscreen,
}: EditorLeftRailProps) {
  return (
    <TooltipProvider delay={120}>
      <nav
        aria-label="Editor tools rail"
        className="hidden h-full w-[56px] shrink-0 flex-col items-center justify-between rounded-[24px] border border-[var(--line)] bg-[var(--surface)] py-3 shadow-[var(--shadow-card)] min-[768px]:flex"
      >
        {/* Top tool modes */}
        <div className="flex flex-col items-center gap-2">
          <RailButton
            label="Sections & order"
            active={panelOpen && activeTab === "sections"}
            onClick={() => onSelectTab("sections")}
          >
            <Layers />
          </RailButton>

          <RailButton
            label="Add blocks & tokens"
            active={panelOpen && activeTab === "blocks"}
            onClick={() => onSelectTab("blocks")}
          >
            <Plus />
          </RailButton>

          <RailButton label="Templates gallery" onClick={onOpenTemplates}>
            <LayoutTemplate />
          </RailButton>

          <RailButton
            label="Canvas & view options"
            active={panelOpen && activeTab === "view"}
            onClick={() => onSelectTab("view")}
          >
            <SlidersHorizontal />
          </RailButton>
        </div>

        {/* Bottom quick actions (keeps canvas top 100% tool-free) */}
        <div className="flex flex-col items-center gap-1.5">
          <span aria-hidden="true" className="mb-1 h-px w-6 bg-[var(--line)]" />

          <RailButton label="Undo (Ctrl+Z)" disabled={!canUndo} onClick={onUndo}>
            <Undo2 />
          </RailButton>

          <RailButton label="Redo (Ctrl+Y)" disabled={!canRedo} onClick={onRedo}>
            <Redo2 />
          </RailButton>

          <RailButton
            label={
              viewMode === "visual"
                ? "Switch to Markdown source"
                : "Switch to Visual canvas"
            }
            active={viewMode === "markdown"}
            onClick={onToggleViewMode}
          >
            {viewMode === "visual" ? <Code2 /> : <Eye />}
          </RailButton>

          <RailButton
            label={
              githubTheme === "light"
                ? "Switch README canvas to dark"
                : "Switch README canvas to light"
            }
            active={githubTheme === "dark"}
            onClick={onToggleGithubTheme}
          >
            {githubTheme === "light" ? <Moon /> : <Sun />}
          </RailButton>

          <RailButton
            label={copied ? "Copied markdown" : "Copy markdown"}
            onClick={onCopyMarkdown}
          >
            {copied ? <Check className="text-[var(--tide)]" /> : <Copy />}
          </RailButton>

          <RailButton label="Fullscreen preview" onClick={onOpenFullscreen}>
            <Maximize2 />
          </RailButton>
        </div>
      </nav>
    </TooltipProvider>
  );
}
