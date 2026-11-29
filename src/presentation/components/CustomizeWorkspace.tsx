"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  Layers,
  Plus,
  SlidersHorizontal,
  Undo2,
  X,
} from "lucide-react";
import type { UndoToastState } from "@/application/useDraftHistory";
import type {
  BackgroundMode,
  CameraView,
  ContributionWindow,
  CreatureConfig,
  CreatureId,
  LanguageCount,
  WaterMode,
} from "@/domain/creature/entities";
import {
  type CustomImageMemoryAsset,
  type ReadmeBadge,
  type ReadmeConfig,
  type ReadmeSectionId,
  type TerminalCardConfig,
} from "@/domain/profile/entities";
import type { GitHubProfileSnapshot } from "@/infrastructure/github/githubClient";
import { copyToClipboard } from "@/infrastructure/browser/downloadAdapter";
import { StudioButton } from "../studio/ui/StudioButton";
import {
  StudioBottomSheet,
  StudioDrawer,
} from "../studio/ui/StudioDialog";
import type { ReadmeZoomMode } from "../studio/ui/ScaledReadmeViewport";
import { ImageStudioDialog } from "./ImageStudioDialog";
import { EditorLeftRail, type LeftRailTab } from "./customize/EditorLeftRail";
import {
  type FormatPanelState,
  type TableRowSize,
  FormatPanel,
} from "./customize/FormatPanel";
import {
  getNextPartId,
  InspectorPanel,
  RightSidebarContent,
  type RightSidebarTab,
} from "./customize/InspectorPanel";
import {
  type CanvasViewMode,
  LiveProfileCanvas,
  type LiveProfileCanvasHandle,
} from "./customize/LiveProfileCanvas";
import { PagePanel } from "./customize/PagePanel";
import {
  LeftSidebarContent,
  ReadmeMapSidebar,
} from "./customize/ReadmeMapSidebar";
import type { CanvasWidthMode } from "./customize/ViewOptionsPopover";
import type { CustomizePartId } from "./customize/customizeTypes";
import { AboutInspector } from "./customize/inspectors/AboutInspector";
import { CreatureInspector } from "./customize/inspectors/CreatureInspector";
import { HeaderInspector } from "./customize/inspectors/HeaderInspector";
import { LinksInspector } from "./customize/inspectors/LinksInspector";
import { TechStackInspector } from "./customize/inspectors/TechStackInspector";
import { TerminalCardInspector } from "./customize/inspectors/TerminalCardInspector";

const LEFT_OPEN_KEY = "dirtyreadme-left-open-v2";
const RIGHT_COLLAPSED_KEY = "dirtyreadme-right-collapsed-v1";
const GH_PREVIEW_THEME_KEY = "dirtyreadme-gh-preview-theme-v1";

const DEFAULT_FORMAT_STATE: FormatPanelState = {
  hasEditor: false,
  headingLabel: "Normal",
  hasHeadingUnderline: false,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  alignLeft: false,
  alignCenter: false,
  alignRight: false,
  bulletList: false,
  orderedList: false,
  taskList: false,
  blockquote: false,
  codeBlock: false,
  inTable: false,
  tableRowSize: "default",
  tableBorderColor: "",
  hasLink: false,
  currentLinkHref: "",
};

interface CustomizeWorkspaceProps {
  activePart: CustomizePartId;
  onChangePart: (part: CustomizePartId) => void;
  onContinueToPublish: () => void;
  creatureConfig: CreatureConfig;
  readmeConfig: ReadmeConfig;
  customBgHex: string;
  snapshot: GitHubProfileSnapshot | null;
  readmeMarkdown: string;
  customImages: Record<string, CustomImageMemoryAsset>;
  imageUrlMap: Record<string, string>;
  restoredNotice?: string | null;
  onDismissRestoredNotice?: () => void;
  onSelectCreature: (creature: CreatureId) => void;
  onSelectView: (view: CameraView) => void;
  onSelectWindow: (windowMode: ContributionWindow) => void;
  onApplyOriginalColors: () => void;
  onApplyAutoLanguageColors: () => void;
  onSetLanguageCount: (count: LanguageCount) => void;
  onUpdateLanguageColor: (index: number, hex: string) => void;
  onUpdateLanguageName: (index: number, name: string) => void;
  onResetLanguageColors: () => void;
  onSetWaterMode: (mode: WaterMode) => void;
  onSetBackgroundMode: (mode: BackgroundMode) => void;
  onUpdateCustomBg: (hex: string) => void;
  onUpdateCreatureConfig: (
    updater: (prev: CreatureConfig) => CreatureConfig
  ) => void;
  onUpdateReadmeField: <K extends keyof ReadmeConfig>(
    key: K,
    value: ReadmeConfig[K]
  ) => void;
  onChangeRawMarkdown: (raw: string | null) => void;
  onAddBadgeToCard: (
    cardId: string,
    badgeId: string,
    beforeBadgeId?: string
  ) => void;
  onRemoveBadgeFromCard: (cardId: string, badgeId: string) => void;
  onMoveBadgeAcrossCards: (
    badgeId: string,
    fromCardId: string,
    toCardId: string,
    targetBadgeId?: string
  ) => void;
  onAddStackCard: (title?: string) => string;
  onRenameStackCard: (cardId: string, title: string) => void;
  onToggleStackCardVisibility: (cardId: string, visible: boolean) => void;
  onDeleteStackCard: (cardId: string) => void;
  onReorderStackCards: (fromIdx: number, toIdx: number) => void;
  onCombineStackCards: () => void;
  onUndoCombineStackCards: () => void;
  onAddCustomBadgeToCard: (
    cardId: string,
    badge: Omit<ReadmeBadge, "enabled">
  ) => void;
  onRegisterCustomImage: (asset: CustomImageMemoryAsset) => void;
  onSetCustomBannerImage: (asset: CustomImageMemoryAsset) => void;
  onClearCustomBannerImage: () => void;
  onUpdateBannerAlt: (alt: string) => void;
  onSyncFromForm: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoToast: UndoToastState | null;
  onUndo: () => void;
  onRedo: () => void;
  onClearAll: () => void;
  onStartFromScratch: () => void;
  onRestoreStarter: () => void;
  onReorderSections: (fromIdx: number, toIdx: number) => void;
  onAddSection: (sectionId: ReadmeSectionId) => void;
  onToggleSectionVisibility: (
    sectionId: ReadmeSectionId,
    visible: boolean
  ) => void;
  onUpdateTerminalCard: (
    updater: (prev: TerminalCardConfig) => TerminalCardConfig,
    coalesceKey?: string
  ) => void;
  onUseTerminalCardAsFullReadme: () => void;
  onShowUndoToast: (message: string) => void;
  onDismissUndoToast: () => void;
}

export function CustomizeWorkspace({
  activePart,
  onChangePart,
  onContinueToPublish,
  creatureConfig,
  readmeConfig,
  customBgHex,
  snapshot,
  readmeMarkdown,
  customImages,
  imageUrlMap,
  restoredNotice,
  onDismissRestoredNotice,
  onSelectCreature,
  onSelectView,
  onSelectWindow,
  onApplyOriginalColors,
  onApplyAutoLanguageColors,
  onSetLanguageCount,
  onUpdateLanguageColor,
  onUpdateLanguageName,
  onResetLanguageColors,
  onSetWaterMode,
  onSetBackgroundMode,
  onUpdateCustomBg,
  onUpdateCreatureConfig,
  onUpdateReadmeField,
  onChangeRawMarkdown,
  onAddBadgeToCard,
  onRemoveBadgeFromCard,
  onMoveBadgeAcrossCards,
  onAddStackCard,
  onRenameStackCard,
  onToggleStackCardVisibility,
  onDeleteStackCard,
  onReorderStackCards,
  onCombineStackCards,
  onUndoCombineStackCards,
  onAddCustomBadgeToCard,
  onRegisterCustomImage,
  onSetCustomBannerImage,
  onClearCustomBannerImage,
  onUpdateBannerAlt,
  onSyncFromForm,
  canUndo,
  canRedo,
  undoToast,
  onUndo,
  onRedo,
  onStartFromScratch,
  onRestoreStarter,
  onReorderSections,
  onAddSection,
  onToggleSectionVisibility,
  onUpdateTerminalCard,
  onUseTerminalCardAsFullReadme,
  onShowUndoToast,
  onDismissUndoToast,
}: CustomizeWorkspaceProps) {
  const canvasRef = useRef<LiveProfileCanvasHandle | null>(null);

  const [leftTab, setLeftTab] = useState<LeftRailTab>("sections");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [rightTab, setRightTab] = useState<RightSidebarTab>("part");

  // Canvas state controlled from Left Rail / View panel (zero tools above canvas!)
  const [githubTheme, setGithubTheme] = useState<"light" | "dark">("light");
  const [viewMode, setViewMode] = useState<CanvasViewMode>("visual");
  const [zoomMode, setZoomMode] = useState<ReadmeZoomMode>("fit");
  const [zoomPct, setZoomPct] = useState(100);
  const [widthMode, setWidthMode] = useState<CanvasWidthMode>("github-848");
  const [showSidebar, setShowSidebar] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [copiedTop, setCopiedTop] = useState(false);

  const [selectedStackCardId, setSelectedStackCardId] = useState<string>(
    readmeConfig.stackCards[0]?.id ?? ""
  );

  // Tablet drawers (< 1280px, >= 768px) & Mobile bottom sheets (< 768px)
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<
    "sections" | "blocks" | "edit" | "view" | null
  >(null);

  const [formatState, setFormatState] =
    useState<FormatPanelState>(DEFAULT_FORMAT_STATE);
  const [exportBusy, setExportBusy] = useState({ webp: false, gif: false });
  const [creatureCopied, setCreatureCopied] = useState(false);

  const [bannerDialogOpen, setBannerDialogOpen] = useState(false);
  const [bannerDialogStep, setBannerDialogStep] = useState<"input" | "crop">(
    "input"
  );

  // Restore user preferences from localStorage (Light preview default!)
  useEffect(() => {
    try {
      const savedLeft = window.localStorage.getItem(LEFT_OPEN_KEY);
      if (savedLeft === "false") {
        queueMicrotask(() => setLeftOpen(false));
      }
      if (window.localStorage.getItem(RIGHT_COLLAPSED_KEY) === "true") {
        queueMicrotask(() => setRightCollapsed(true));
      }
      const savedGh = window.localStorage.getItem(GH_PREVIEW_THEME_KEY);
      if (savedGh === "dark" || savedGh === "light") {
        queueMicrotask(() => setGithubTheme(savedGh));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleGithubThemeChange = useCallback((next: "light" | "dark") => {
    setGithubTheme(next);
    try {
      window.localStorage.setItem(GH_PREVIEW_THEME_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLeftPanelOpen = useCallback((next: boolean) => {
    setLeftOpen(next);
    try {
      window.localStorage.setItem(LEFT_OPEN_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleLeftPanel = useCallback(() => {
    setLeftOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(LEFT_OPEN_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const toggleRightCollapsed = useCallback(() => {
    setRightCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(RIGHT_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleSelectRailTab = useCallback(
    (tab: LeftRailTab) => {
      if (typeof window !== "undefined" && window.innerWidth < 1280) {
        setLeftTab(tab);
        setLeftDrawerOpen(true);
        return;
      }
      if (leftOpen && leftTab === tab) {
        setLeftPanelOpen(false);
      } else {
        setLeftTab(tab);
        setLeftPanelOpen(true);
      }
    },
    [leftOpen, leftTab, setLeftPanelOpen]
  );

  // Keyboard shortcuts "[", "]" for sidebars and Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y for unified history
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isPlainTextInput = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT")
      );

      if ((event.metaKey || event.ctrlKey) && !isPlainTextInput) {
        const key = event.key.toLowerCase();
        if (key === "z" && !event.shiftKey) {
          event.preventDefault();
          onUndo();
          return;
        }
        if ((key === "z" && event.shiftKey) || (key === "y" && !event.shiftKey)) {
          event.preventDefault();
          onRedo();
          return;
        }
      }

      if (isPlainTextInput || target?.isContentEditable) {
        return;
      }
      if (event.key === "[") {
        event.preventDefault();
        toggleLeftPanel();
      } else if (event.key === "]") {
        event.preventDefault();
        toggleRightCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onRedo, onUndo, toggleLeftPanel, toggleRightCollapsed]);

  // Auto-dismiss undo toast after 6 seconds
  useEffect(() => {
    if (!undoToast) return;
    const timer = window.setTimeout(() => {
      onDismissUndoToast();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [onDismissUndoToast, undoToast]);

  // Auto-dismiss restored notice after 5 seconds
  useEffect(() => {
    if (!restoredNotice || !onDismissRestoredNotice) return;
    const timer = window.setTimeout(() => {
      onDismissRestoredNotice();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [restoredNotice, onDismissRestoredNotice]);

  const activeCustomBannerAsset =
    readmeConfig.customBannerImagePath &&
    customImages[readmeConfig.customBannerImagePath]
      ? customImages[readmeConfig.customBannerImagePath]
      : null;

  const handleSelectPart = useCallback(
    (part: CustomizePartId, stackCardId?: string) => {
      onChangePart(part);
      setRightTab("part");
      if (stackCardId) {
        setSelectedStackCardId(stackCardId);
      }
      canvasRef.current?.scrollToPart(part);
    },
    [onChangePart]
  );

  const handleAdvancePart = () => {
    const next = getNextPartId(activePart);
    if (next) {
      handleSelectPart(next);
    } else {
      setRightDrawerOpen(false);
      setMobileSheet(null);
      onContinueToPublish();
    }
  };

  const handleOpenBannerDialog = (step: "input" | "crop" = "input") => {
    setBannerDialogStep(step);
    setBannerDialogOpen(true);
  };

  const handleCopyCreatureMarkdown = async () => {
    const safeUser = creatureConfig.username.trim() || "your-username";
    const src = readmeConfig.useOutputBranchUrl
      ? `https://raw.githubusercontent.com/${safeUser}/${safeUser}/output/creature.webp`
      : "./creature.webp";
    await copyToClipboard(
      `<img src="${src}" width="${readmeConfig.imageWidth}" alt="${creatureConfig.creature}" />`
    );
    setCreatureCopied(true);
    window.setTimeout(() => setCreatureCopied(false), 1600);
  };

  const handleCopyFullMarkdown = async () => {
    await copyToClipboard(readmeMarkdown);
    setCopiedTop(true);
    window.setTimeout(() => setCopiedTop(false), 1600);
  };

  const partContent = (
    <>
      {activePart === "header" && (
        <HeaderInspector
          markdown={readmeConfig.advancedProfileMarkdown}
          onChangeMarkdown={(next) =>
            onUpdateReadmeField("advancedProfileMarkdown", next)
          }
          onSyncFromForm={onSyncFromForm}
        />
      )}

      {activePart === "about" && (
        <AboutInspector
          markdown={readmeConfig.advancedProfileMarkdown}
          onChangeMarkdown={(next) =>
            onUpdateReadmeField("advancedProfileMarkdown", next)
          }
          onInsertSnippet={(snippet) =>
            canvasRef.current?.insertSnippet(snippet)
          }
        />
      )}

      {activePart === "stack" && (
        <TechStackInspector
          readmeConfig={readmeConfig}
          selectedCardId={selectedStackCardId}
          onSelectCardId={setSelectedStackCardId}
          onAddBadgeToCard={onAddBadgeToCard}
          onRemoveBadgeFromCard={onRemoveBadgeFromCard}
          onMoveBadgeAcrossCards={onMoveBadgeAcrossCards}
          onAddStackCard={onAddStackCard}
          onRenameStackCard={onRenameStackCard}
          onToggleStackCardVisibility={onToggleStackCardVisibility}
          onDeleteStackCard={onDeleteStackCard}
          onReorderStackCards={onReorderStackCards}
          onCombineStackCards={onCombineStackCards}
          onUndoCombineStackCards={onUndoCombineStackCards}
          onAddCustomBadgeToCard={onAddCustomBadgeToCard}
        />
      )}

      {activePart === "links" && (
        <LinksInspector
          creatureConfig={creatureConfig}
          readmeConfig={readmeConfig}
          onUpdateField={onUpdateReadmeField}
        />
      )}

      {activePart === "creature" && (
        <CreatureInspector
          creatureConfig={creatureConfig}
          readmeConfig={readmeConfig}
          customBgHex={customBgHex}
          snapshot={snapshot}
          activeCustomBannerAsset={activeCustomBannerAsset}
          onSelectCreature={onSelectCreature}
          onSelectView={onSelectView}
          onSelectWindow={onSelectWindow}
          onApplyOriginalColors={onApplyOriginalColors}
          onApplyAutoLanguageColors={onApplyAutoLanguageColors}
          onSetLanguageCount={onSetLanguageCount}
          onUpdateLanguageColor={onUpdateLanguageColor}
          onUpdateLanguageName={onUpdateLanguageName}
          onResetLanguageColors={onResetLanguageColors}
          onSetWaterMode={onSetWaterMode}
          onSetBackgroundMode={onSetBackgroundMode}
          onUpdateCustomBg={onUpdateCustomBg}
          onUpdateCreatureConfig={onUpdateCreatureConfig}
          onUpdateReadmeField={onUpdateReadmeField}
          onOpenBannerImageStudio={handleOpenBannerDialog}
          onRemoveBannerImage={onClearCustomBannerImage}
          onUpdateBannerAlt={onUpdateBannerAlt}
          onExportWebP={() => void canvasRef.current?.exportWebP()}
          onExportGif={() => void canvasRef.current?.exportGif()}
          onCopyCreatureImage={() => void handleCopyCreatureMarkdown()}
          webpBusy={exportBusy.webp}
          gifBusy={exportBusy.gif}
          creatureCopied={creatureCopied}
        />
      )}

      {activePart === "terminal" && (
        <TerminalCardInspector
          creatureConfig={creatureConfig}
          terminalCard={readmeConfig.terminalCard}
          snapshot={snapshot}
          githubTheme={githubTheme}
          onGithubThemeChange={handleGithubThemeChange}
          onSelectCreature={onSelectCreature}
          onUpdateTerminalCard={onUpdateTerminalCard}
          onUseAsFullReadme={onUseTerminalCardAsFullReadme}
        />
      )}
    </>
  );

  const formatActions = {
    setParagraph: () => canvasRef.current?.getFormatActions().setParagraph(),
    toggleHeading: (level: 1 | 2 | 3 | 4) =>
      canvasRef.current?.getFormatActions().toggleHeading(level),
    toggleHeadingUnderline: () =>
      canvasRef.current?.getFormatActions().toggleHeadingUnderline(),
    toggleBold: () => canvasRef.current?.getFormatActions().toggleBold(),
    toggleItalic: () => canvasRef.current?.getFormatActions().toggleItalic(),
    toggleUnderline: () =>
      canvasRef.current?.getFormatActions().toggleUnderline(),
    toggleStrike: () => canvasRef.current?.getFormatActions().toggleStrike(),
    toggleCode: () => canvasRef.current?.getFormatActions().toggleCode(),
    clearFormatting: () =>
      canvasRef.current?.getFormatActions().clearFormatting(),
    setAlign: (align: "left" | "center" | "right") =>
      canvasRef.current?.getFormatActions().setAlign(align),
    toggleBulletList: () =>
      canvasRef.current?.getFormatActions().toggleBulletList(),
    toggleOrderedList: () =>
      canvasRef.current?.getFormatActions().toggleOrderedList(),
    toggleTaskList: () => canvasRef.current?.getFormatActions().toggleTaskList(),
    toggleBlockquote: () =>
      canvasRef.current?.getFormatActions().toggleBlockquote(),
    toggleCodeBlock: () =>
      canvasRef.current?.getFormatActions().toggleCodeBlock(),
    applyLink: (url: string) =>
      canvasRef.current?.getFormatActions().applyLink(url),
    removeLink: () => canvasRef.current?.getFormatActions().removeLink(),
    addTableRow: () => canvasRef.current?.getFormatActions().addTableRow(),
    deleteTableRow: () =>
      canvasRef.current?.getFormatActions().deleteTableRow(),
    addTableColumn: () =>
      canvasRef.current?.getFormatActions().addTableColumn(),
    deleteTableColumn: () =>
      canvasRef.current?.getFormatActions().deleteTableColumn(),
    deleteTable: () => canvasRef.current?.getFormatActions().deleteTable(),
    setTableColumnWidth: (width: number | null) =>
      canvasRef.current?.getFormatActions().setTableColumnWidth(width),
    setTableRowSize: (size: TableRowSize) =>
      canvasRef.current?.getFormatActions().setTableRowSize(size),
    setTableBorderColor: (color: string) =>
      canvasRef.current?.getFormatActions().setTableBorderColor(color),
  };

  const formatContent = (
    <FormatPanel state={formatState} actions={formatActions} />
  );

  const pageContent = (
    <PagePanel
      activePart={activePart}
      readmeConfig={readmeConfig}
      githubTheme={githubTheme}
      onGithubThemeChange={handleGithubThemeChange}
      onUpdateReadmeField={onUpdateReadmeField}
    />
  );

  const leftSharedProps = {
    activeRailTab: leftTab,
    onChangeRailTab: setLeftTab,
    activePart,
    onSelectPart: (part: CustomizePartId) => handleSelectPart(part),
    creatureConfig,
    readmeConfig,
    onInsertBlock: (action: Parameters<LiveProfileCanvasHandle["insertBlock"]>[0]) =>
      canvasRef.current?.insertBlock(action),
    onInsertEmoji: (emoji: string) => canvasRef.current?.insertEmoji(emoji),
    onInsertSnippet: (id: "status" | "roadmap" | "visitors") =>
      canvasRef.current?.insertSnippetById(id),
    onOpenTemplates: () => canvasRef.current?.openTemplates(),
    onInsertToken: (token: string) => canvasRef.current?.insertToken(token),
    onReorderSections,
    onAddSection,
    onToggleSectionVisibility,
    onStartFromScratch,
    onRestoreStarter,
    viewMode,
    onViewModeChange: setViewMode,
    githubTheme,
    onGithubThemeChange: handleGithubThemeChange,
    zoomMode,
    onZoomModeChange: setZoomMode,
    zoomPct,
    widthMode,
    onWidthModeChange: setWidthMode,
    showSidebar,
    onShowSidebarChange: setShowSidebar,
    copied: copiedTop,
    onCopyMarkdown: () => void handleCopyFullMarkdown(),
    onOpenFullscreen: () => setFullscreen(true),
  };

  return (
    <div className="relative mx-auto flex w-full max-w-[1840px] flex-col px-2.5 pt-1 pb-24 min-[768px]:h-[calc(100dvh-64px)] min-[768px]:overflow-hidden min-[768px]:px-4 min-[768px]:pb-3">
      {/* Restore Toast (5s auto-dismiss) */}
      {restoredNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 z-50 flex max-w-md items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-[13px] text-[var(--text)] shadow-[var(--shadow-float)]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="size-4 shrink-0 text-[var(--tide)]" />
            <span>{restoredNotice}</span>
          </div>
          {onDismissRestoredNotice && (
            <StudioButton
              variant="ghost"
              size="icon"
              onClick={onDismissRestoredNotice}
              aria-label="Dismiss notice"
              className="size-7 shrink-0"
            >
              <X />
            </StudioButton>
          )}
        </div>
      )}

      {/* Main Floating Bento Grid */}
      <div className="flex min-h-0 min-w-0 flex-1 items-stretch gap-3">
        {/* Far-Left Vertical Icon Rail (>= 768px) */}
        <EditorLeftRail
          activeTab={leftTab}
          panelOpen={leftOpen}
          onSelectTab={handleSelectRailTab}
          onOpenTemplates={() => canvasRef.current?.openTemplates()}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          viewMode={viewMode}
          onToggleViewMode={() =>
            setViewMode((prev) => (prev === "visual" ? "markdown" : "visual"))
          }
          githubTheme={githubTheme}
          onToggleGithubTheme={() =>
            handleGithubThemeChange(githubTheme === "light" ? "dark" : "light")
          }
          copied={copiedTop}
          onCopyMarkdown={() => void handleCopyFullMarkdown()}
          onOpenFullscreen={() => setFullscreen(true)}
        />

        {/* Desktop Collapsible Left Panel (>= 1280px) */}
        <ReadmeMapSidebar
          open={leftOpen}
          onClose={() => setLeftPanelOpen(false)}
          {...leftSharedProps}
        />

        {/* Center Floating README Canvas (zero top editor bar!) */}
        <LiveProfileCanvas
          ref={canvasRef}
          activePart={activePart}
          selectedStackCardId={selectedStackCardId}
          onSelectPart={handleSelectPart}
          onEditorFocus={() => setRightTab("format")}
          onFormatStateChange={setFormatState}
          onExportBusyChange={setExportBusy}
          creatureConfig={creatureConfig}
          readmeConfig={readmeConfig}
          readmeMarkdown={readmeMarkdown}
          snapshot={snapshot}
          imageUrlMap={imageUrlMap}
          activeCustomBannerAsset={activeCustomBannerAsset}
          githubTheme={githubTheme}
          onGithubThemeChange={handleGithubThemeChange}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          zoomMode={zoomMode}
          onZoomPctChange={setZoomPct}
          widthMode={widthMode}
          showSidebar={showSidebar}
          fullscreen={fullscreen}
          onFullscreenChange={setFullscreen}
          onUpdateReadmeField={onUpdateReadmeField}
          onChangeRawMarkdown={onChangeRawMarkdown}
          onAddStackCard={onAddStackCard}
          onToggleStackCardVisibility={onToggleStackCardVisibility}
          onDeleteStackCard={onDeleteStackCard}
          onReorderStackCards={onReorderStackCards}
          onAddBadgeToCard={onAddBadgeToCard}
          onRemoveBadgeFromCard={onRemoveBadgeFromCard}
          onMoveBadgeAcrossCards={onMoveBadgeAcrossCards}
          onAddCustomBadgeToCard={onAddCustomBadgeToCard}
          onSyncFromForm={onSyncFromForm}
          onRegisterCustomImage={onRegisterCustomImage}
          onSelectView={onSelectView}
          onReorderSections={onReorderSections}
          onAddSection={onAddSection}
          onToggleSectionVisibility={onToggleSectionVisibility}
          onRestoreStarter={onRestoreStarter}
          onShowUndoToast={onShowUndoToast}
          onFocusAddToReadme={() => {
            if (window.innerWidth < 768) {
              setMobileSheet("blocks");
            } else if (window.innerWidth < 1280) {
              setLeftTab("blocks");
              setLeftDrawerOpen(true);
            } else {
              setLeftTab("blocks");
              setLeftPanelOpen(true);
            }
          }}
        />

        {/* Desktop Collapsible Right Inspector Panel (>= 1280px) */}
        <InspectorPanel
          collapsed={rightCollapsed}
          onToggleCollapsed={toggleRightCollapsed}
          activeTab={rightTab}
          onTabChange={setRightTab}
          activePart={activePart}
          onAdvancePart={handleAdvancePart}
          partContent={partContent}
          formatContent={formatContent}
          pageContent={pageContent}
        />
      </div>

      {/* Tablet (768px - 1279px) Floating Inspector Pill */}
      <div className="fixed right-5 bottom-5 z-30 hidden min-[768px]:block min-[1280px]:hidden">
        <StudioButton
          variant="primary"
          size="lg"
          pill
          onClick={() => setRightDrawerOpen(true)}
          className="shadow-[var(--shadow-float)]"
        >
          <SlidersHorizontal className="size-4" />
          <span>Inspector</span>
        </StudioButton>
      </div>

      {/* Mobile (< 768px) Floating Bottom Pill Dock */}
      <nav
        aria-label="Mobile editor tools"
        className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-around gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 p-1.5 shadow-[var(--shadow-float)] backdrop-blur-xl min-[768px]:hidden"
      >
        <button
          type="button"
          onClick={() => setMobileSheet("sections")}
          className="flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          <Layers className="size-4" />
          <span>Sections</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("blocks")}
          className="flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          <Plus className="size-4" />
          <span>Blocks</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("edit")}
          className="flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-full bg-[var(--primary)] py-1.5 text-[11px] font-semibold text-[var(--on-primary)]"
        >
          <SlidersHorizontal className="size-4" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("view")}
          className="flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          <Eye className="size-4" />
          <span>View</span>
        </button>
      </nav>

      {/* Destructive Action Undo Toast (6s auto-dismiss) */}
      {undoToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-[13px] text-[var(--text)] shadow-[var(--shadow-float)] min-[768px]:bottom-6"
        >
          <span>{undoToast.message}</span>
          <StudioButton
            variant="secondary"
            size="sm"
            pill
            onClick={onUndo}
            className="h-7 gap-1 px-2.5 text-[12px]"
          >
            <Undo2 className="size-3" />
            <span>Undo</span>
          </StudioButton>
          <StudioButton
            variant="ghost"
            size="icon"
            onClick={onDismissUndoToast}
            aria-label="Dismiss undo notice"
            className="size-7 rounded-full"
          >
            <X />
          </StudioButton>
        </div>
      )}

      {/* Tablet Left Drawer (768px - 1279px) */}
      <StudioDrawer
        open={leftDrawerOpen}
        onOpenChange={setLeftDrawerOpen}
        side="left"
        title="Sections, blocks & view"
      >
        <LeftSidebarContent
          {...leftSharedProps}
          onSelectPart={(part) => {
            handleSelectPart(part);
            setLeftDrawerOpen(false);
          }}
          onInsertBlock={(action) => {
            canvasRef.current?.insertBlock(action);
            setLeftDrawerOpen(false);
          }}
          onInsertEmoji={(emoji) => {
            canvasRef.current?.insertEmoji(emoji);
            setLeftDrawerOpen(false);
          }}
          onInsertSnippet={(id) => {
            canvasRef.current?.insertSnippetById(id);
            setLeftDrawerOpen(false);
          }}
          onOpenTemplates={() => {
            setLeftDrawerOpen(false);
            canvasRef.current?.openTemplates();
          }}
          onInsertToken={(token) => {
            canvasRef.current?.insertToken(token);
            setLeftDrawerOpen(false);
          }}
        />
      </StudioDrawer>

      {/* Tablet Right Inspector Drawer (768px - 1279px) */}
      <StudioDrawer
        open={rightDrawerOpen}
        onOpenChange={setRightDrawerOpen}
        side="right"
        title="Inspector"
      >
        <RightSidebarContent
          activeTab={rightTab}
          onTabChange={setRightTab}
          activePart={activePart}
          onAdvancePart={handleAdvancePart}
          partContent={partContent}
          formatContent={formatContent}
          pageContent={pageContent}
        />
      </StudioDrawer>

      {/* Mobile Bottom Sheet (< 768px) */}
      <StudioBottomSheet
        open={mobileSheet !== null}
        onOpenChange={(open) => {
          if (!open) setMobileSheet(null);
        }}
        title={
          mobileSheet === "sections"
            ? "Sections & order"
            : mobileSheet === "blocks"
              ? "Add blocks & tokens"
              : mobileSheet === "view"
                ? "Canvas & view"
                : "Edit & format"
        }
      >
        {mobileSheet === "edit" ? (
          <RightSidebarContent
            activeTab={rightTab}
            onTabChange={setRightTab}
            activePart={activePart}
            onAdvancePart={handleAdvancePart}
            partContent={partContent}
            formatContent={formatContent}
            pageContent={pageContent}
          />
        ) : (
          <LeftSidebarContent
            {...leftSharedProps}
            activeRailTab={
              mobileSheet === "blocks"
                ? "blocks"
                : mobileSheet === "view"
                  ? "view"
                  : "sections"
            }
            onChangeRailTab={(tab) => setMobileSheet(tab)}
            onSelectPart={(part) => {
              handleSelectPart(part);
              setMobileSheet(null);
            }}
            onInsertBlock={(action) => {
              canvasRef.current?.insertBlock(action);
              setMobileSheet(null);
            }}
            onInsertEmoji={(emoji) => {
              canvasRef.current?.insertEmoji(emoji);
              setMobileSheet(null);
            }}
            onInsertSnippet={(id) => {
              canvasRef.current?.insertSnippetById(id);
              setMobileSheet(null);
            }}
            onOpenTemplates={() => {
              setMobileSheet(null);
              canvasRef.current?.openTemplates();
            }}
            onInsertToken={(token) => {
              canvasRef.current?.insertToken(token);
              setMobileSheet(null);
            }}
          />
        )}
      </StudioBottomSheet>

      {/* Shared Custom Banner Image Studio Dialog */}
      <ImageStudioDialog
        open={bannerDialogOpen}
        onOpenChange={setBannerDialogOpen}
        mode="banner"
        username={creatureConfig.username}
        githubTheme={githubTheme}
        initialAsset={
          bannerDialogStep === "crop" ? activeCustomBannerAsset : null
        }
        initialStep={bannerDialogStep}
        onConfirmAsset={(asset) => {
          onSetCustomBannerImage(asset);
        }}
        onRemoveExisting={
          activeCustomBannerAsset
            ? () => {
                onClearCustomBannerImage();
              }
            : undefined
        }
      />
    </div>
  );
}
