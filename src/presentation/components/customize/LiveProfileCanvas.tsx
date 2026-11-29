"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import ImageExtension from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  Building2,
  Check,
  Code,
  Copy,
  Edit3,
  EyeOff,
  FileCode2,
  FileText,
  GripVertical,
  Heading,
  Image as ImageIcon,
  Italic,
  Layers,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  MapPin,
  Moon,
  Pilcrow,
  Plus,
  Quote,
  RefreshCw,
  SeparatorHorizontal,
  Smile,
  Sparkles,
  Strikethrough,
  Sun,
  Table2,
  Terminal,
  Underline as UnderlineIcon,
  ExternalLink,
} from "lucide-react";
import { cn } from "cn";
import type { CameraView, CreatureConfig } from "@/domain/creature/entities";
import {
  derivePalette,
  getCreatureMeta,
  getEvolutionStage,
  getSpriteKey,
  getViewDisplayLabel,
  getVisibleLanguages,
} from "@/domain/creature/services";
import {
  type CustomImageMemoryAsset,
  type ReadmeBadge,
  type ReadmeConfig,
  type ReadmeSectionId,
} from "@/domain/profile/entities";
import {
  markdownToEditorHtml,
  tiptapJsonToGithubMarkdown,
} from "@/domain/profile/markdownRichText";
import {
  normalizeSectionOrder,
  resolveDynamicTokens,
} from "@/domain/profile/readmeService";
import {
  copyToClipboard,
  downloadBlobFile,
} from "@/infrastructure/browser/downloadAdapter";
import { loadCreatureSprite } from "@/infrastructure/browser/spriteLoader";
import {
  encodeAnimatedGifFromCreature,
  encodeAnimatedWebPFromCreature,
} from "@/infrastructure/browser/webpEncoder";
import type { GitHubProfileSnapshot } from "@/infrastructure/github/githubClient";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useDebouncedValue } from "../../studio/hooks/useDebouncedValue";
import {
  ScaledReadmeViewport,
  type ReadmeZoomMode,
} from "../../studio/ui/ScaledReadmeViewport";
import { StudioButton } from "../../studio/ui/StudioButton";
import { StudioDialog } from "../../studio/ui/StudioDialog";
import { CreatureAnimatedView } from "../CreatureAnimatedView";
import { ImageStudioDialog } from "../ImageStudioDialog";
import { CanvasLinksSection } from "./CanvasLinksSection";
import { CanvasStackSection } from "./CanvasStackSection";
import { CanvasTerminalCardSection } from "./CanvasTerminalCardSection";
import type { FormatPanelActions, FormatPanelState } from "./FormatPanel";
import {
  DIRTYREADME_BLOCK_MIME,
  type CanvasDropPayload,
  type InsertBlockAction,
} from "./InsertPalette";
import { TemplateGalleryDialog } from "./TemplateGalleryDialog";
import type { CanvasWidthMode } from "./ViewOptionsPopover";
import type { CustomizePartId } from "./customizeTypes";

const StudioImageExtension = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      repoPath: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-repo-path"),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.repoPath ? { "data-repo-path": String(attrs.repoPath) } : {},
      },
    };
  },
});

export type CanvasViewMode = "visual" | "markdown";

function normalizeInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./")
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function isValidUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)
  ) {
    return true;
  }
  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const u = new URL(candidate);
    return Boolean(u.hostname && u.hostname.includes("."));
  } catch {
    return false;
  }
}

interface SlashState {
  from: number;
  to: number;
  query: string;
  top: number;
  left: number;
}

interface SlashItem {
  id: string;
  label: string;
  description: string;
  keywords: string;
  icon: React.ReactNode;
}

const SLASH_ITEMS: SlashItem[] = [
  {
    id: "heading",
    label: "Heading",
    description: "Medium section heading with GitHub divider",
    keywords: "h1 h2 h3 title heading",
    icon: <Heading className="size-4" />,
  },
  {
    id: "paragraph",
    label: "Paragraph",
    description: "Plain body text paragraph",
    keywords: "text body paragraph normal",
    icon: <Pilcrow className="size-4" />,
  },
  {
    id: "bulletList",
    label: "Bullet list",
    description: "Unordered list of short points",
    keywords: "bullet unordered list",
    icon: <List className="size-4" />,
  },
  {
    id: "orderedList",
    label: "Numbered list",
    description: "Ordered steps list",
    keywords: "numbered ordered list steps",
    icon: <ListOrdered className="size-4" />,
  },
  {
    id: "taskList",
    label: "Checklist",
    description: "Interactive markdown checkboxes",
    keywords: "check task todo roadmap",
    icon: <CheckSquareIcon />,
  },
  {
    id: "quote",
    label: "Quote",
    description: "Highlighted blockquote callout",
    keywords: "blockquote callout quote",
    icon: <Quote className="size-4" />,
  },
  {
    id: "codeBlock",
    label: "Code block",
    description: "Fenced monospace snippet",
    keywords: "code pre snippet block",
    icon: <FileCode2 className="size-4" />,
  },
  {
    id: "table",
    label: "Table",
    description: "Three column GitHub table",
    keywords: "table grid rows columns",
    icon: <Table2 className="size-4" />,
  },
  {
    id: "divider",
    label: "Divider",
    description: "Horizontal rule separator",
    keywords: "divider hr rule line",
    icon: <SeparatorHorizontal className="size-4" />,
  },
  {
    id: "image",
    label: "Image",
    description: "Upload, crop and convert a WebP image or URL",
    keywords: "image picture photo webp banner",
    icon: <ImageIcon className="size-4" />,
  },
  {
    id: "emoji",
    label: "Emoji",
    description: "Pick an emoji to insert in your text",
    keywords: "emoji icon",
    icon: <Smile className="size-4" />,
  },
  {
    id: "stackGroup",
    label: "Tech stack group",
    description: "Create a new tech badge group",
    keywords: "tech stack badges skills group",
    icon: <Layers className="size-4" />,
  },
  {
    id: "linksRow",
    label: "Links row",
    description: "Show and focus your social link buttons",
    keywords: "links social buttons cta",
    icon: <Link2 className="size-4" />,
  },
  {
    id: "snippet",
    label: "Snippet",
    description: "Insert structured developer status bullets",
    keywords: "snippet status template",
    icon: <Sparkles className="size-4" />,
  },
];

function CheckSquareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

const BUBBLE_MENU_OPTIONS = {
  placement: "top" as const,
  offset: 8,
  strategy: "fixed" as const,
};

const getBubbleMenuContainer = () =>
  document.querySelector<HTMLElement>('[data-app="studio"]') ?? document.body;

const shouldShowBubbleMenu = ({
  editor: ed,
}: {
  editor: {
    state: { selection: { empty: boolean } };
    isActive: (name: string) => boolean;
    getAttributes: (name: string) => Record<string, unknown>;
  };
}) => {
  if (ed.state.selection.empty) return false;
  if (ed.isActive("image")) {
    return String(ed.getAttributes("image").src ?? "").includes(
      "komarev.com/ghpvc"
    );
  }
  return true;
};

const SECTION_LABELS: Record<ReadmeSectionId, string> = {
  intro: "Header & About",
  stack: "Tech Stack",
  links: "Social Links",
  creature: "Banner & Creature",
  stats: "Activity Stats",
  terminal: "Terminal Card",
};

interface SectionDragState {
  sectionId: ReadmeSectionId;
  fromIndex: number;
  targetIndex: number;
  x: number;
  y: number;
}

export interface LiveProfileCanvasHandle {
  insertToken: (token: string) => void;
  insertSnippet: (markdown: string) => void;
  insertSnippetById: (snippetId: "status" | "roadmap" | "visitors") => void;
  insertBlock: (action: InsertBlockAction) => void;
  insertEmoji: (emoji: string) => void;
  openTemplates: () => void;
  openEditorImageStudio: () => void;
  scrollToPart: (part: CustomizePartId) => void;
  exportWebP: () => Promise<void>;
  exportGif: () => Promise<void>;
  getFormatActions: () => FormatPanelActions;
}

interface LiveProfileCanvasProps {
  activePart: CustomizePartId;
  selectedStackCardId: string;
  onSelectPart: (part: CustomizePartId, stackCardId?: string) => void;
  onEditorFocus?: () => void;
  onFormatStateChange?: (state: FormatPanelState) => void;
  onExportBusyChange?: (busy: { webp: boolean; gif: boolean }) => void;
  creatureConfig: CreatureConfig;
  readmeConfig: ReadmeConfig;
  readmeMarkdown: string;
  snapshot: GitHubProfileSnapshot | null;
  imageUrlMap: Record<string, string>;
  activeCustomBannerAsset?: CustomImageMemoryAsset | null;
  githubTheme: "light" | "dark";
  onGithubThemeChange?: (theme: "light" | "dark") => void;
  viewMode: CanvasViewMode;
  onViewModeChange: (mode: CanvasViewMode) => void;
  zoomMode: ReadmeZoomMode;
  onZoomPctChange?: (pct: number) => void;
  widthMode: CanvasWidthMode;
  showSidebar: boolean;
  fullscreen: boolean;
  onFullscreenChange: (open: boolean) => void;
  onUpdateReadmeField: <K extends keyof ReadmeConfig>(
    key: K,
    value: ReadmeConfig[K]
  ) => void;
  onChangeRawMarkdown: (raw: string | null) => void;
  onAddStackCard: (title?: string) => string;
  onToggleStackCardVisibility: (cardId: string, visible: boolean) => void;
  onDeleteStackCard: (cardId: string) => void;
  onReorderStackCards: (fromIdx: number, toIdx: number) => void;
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
  onAddCustomBadgeToCard: (
    cardId: string,
    badge: Omit<ReadmeBadge, "enabled">
  ) => void;
  onSyncFromForm: () => void;
  onRegisterCustomImage: (asset: CustomImageMemoryAsset) => void;
  onSelectView: (view: CameraView) => void;
  onReorderSections: (fromIdx: number, toIdx: number) => void;
  onAddSection: (sectionId: ReadmeSectionId) => void;
  onToggleSectionVisibility: (
    sectionId: ReadmeSectionId,
    visible: boolean
  ) => void;
  onRestoreStarter: () => void;
  onShowUndoToast: (message: string) => void;
  onFocusAddToReadme?: () => void;
}

export const LiveProfileCanvas = forwardRef<
  LiveProfileCanvasHandle,
  LiveProfileCanvasProps
>(function LiveProfileCanvas(
  {
    activePart,
    selectedStackCardId,
    onSelectPart,
    onEditorFocus,
    onFormatStateChange,
    onExportBusyChange,
    creatureConfig,
    readmeConfig,
    readmeMarkdown,
    snapshot,
    imageUrlMap,
    activeCustomBannerAsset,
    githubTheme,
    onGithubThemeChange,
    viewMode,
    onViewModeChange,
    zoomMode,
    onZoomPctChange,
    widthMode,
    showSidebar,
    fullscreen,
    onFullscreenChange,
    onUpdateReadmeField,
    onChangeRawMarkdown,
    onAddStackCard,
    onToggleStackCardVisibility,
    onDeleteStackCard,
    onReorderStackCards,
    onAddBadgeToCard,
    onRemoveBadgeFromCard,
    onMoveBadgeAcrossCards,
    onAddCustomBadgeToCard,
    onRegisterCustomImage,
    onReorderSections,
    onAddSection,
    onToggleSectionVisibility,
    onRestoreStarter,
    onShowUndoToast,
    onFocusAddToReadme,
  },
  ref
) {
  const [fitZoom, setFitZoom] = useState(1);
  const [rawWrapLines, setRawWrapLines] = useState(true);
  const [editRawMode, setEditRawMode] = useState(false);

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [editorImageOpen, setEditorImageOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [paletteDragOver, setPaletteDragOver] = useState(false);

  const [bubbleLinkMode, setBubbleLinkMode] = useState(false);
  const [bubbleLinkInput, setBubbleLinkInput] = useState("https://");
  const [tableRowSize, setTableRowSize] = useState<
    "compact" | "default" | "spacious" | "tall"
  >("default");
  const [tableBorderColor, setTableBorderColor] = useState("");

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const webpBusyRef = useRef(false);
  const gifBusyRef = useRef(false);

  const [slashState, setSlashState] = useState<SlashState | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);

  // Section drag-and-drop state
  const [sectionDrag, setSectionDrag] = useState<SectionDragState | null>(null);
  const sectionDragRef = useRef<SectionDragState | null>(null);
  const sectionGhostRef = useRef<HTMLDivElement | null>(null);
  const sectionRafRef = useRef<number | null>(null);
  const sectionPendingRef = useRef<{
    sectionId: ReadmeSectionId;
    fromIndex: number;
    startX: number;
    startY: number;
  } | null>(null);

  const canvasScrollRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedMarkdownRef = useRef<string>(
    readmeConfig.advancedProfileMarkdown
  );
  const onUpdateFieldRef = useRef(onUpdateReadmeField);
  const onSelectPartRef = useRef(onSelectPart);
  const onFormatStateChangeRef = useRef(onFormatStateChange);
  const creatureConfigRef = useRef(creatureConfig);
  const tableRowSizeRef = useRef(tableRowSize);
  const tableBorderColorRef = useRef(tableBorderColor);
  const viewModeRef = useRef(viewMode);

  useEffect(() => {
    onUpdateFieldRef.current = onUpdateReadmeField;
  }, [onUpdateReadmeField]);

  useEffect(() => {
    onSelectPartRef.current = onSelectPart;
  }, [onSelectPart]);

  useEffect(() => {
    onFormatStateChangeRef.current = onFormatStateChange;
  }, [onFormatStateChange]);

  useEffect(() => {
    creatureConfigRef.current = creatureConfig;
  }, [creatureConfig]);

  useEffect(() => {
    tableRowSizeRef.current = tableRowSize;
  }, [tableRowSize]);

  useEffect(() => {
    tableBorderColorRef.current = tableBorderColor;
  }, [tableBorderColor]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  const filteredSlashItems = useMemo(() => {
    if (!slashState) return [];
    const q = slashState.query.trim().toLowerCase();
    if (!q) return SLASH_ITEMS;
    return SLASH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [slashState]);

  const slashStateRef = useRef(slashState);
  const filteredSlashRef = useRef(filteredSlashItems);
  const slashIndexRef = useRef(slashIndex);

  useEffect(() => {
    slashStateRef.current = slashState;
  }, [slashState]);

  useEffect(() => {
    filteredSlashRef.current = filteredSlashItems;
  }, [filteredSlashItems]);

  useEffect(() => {
    slashIndexRef.current = slashIndex;
  }, [slashIndex]);

  const executeSlashCommandRef = useRef<(item: SlashItem) => void>(() => {});
  const lastFormatStateJsonRef = useRef("");

  const syncFormatState = useCallback(
    (activeEditor: Editor | null) => {
      const nextState: FormatPanelState = {
        hasEditor: Boolean(activeEditor && viewModeRef.current === "visual"),
        headingLabel: activeEditor?.isActive("heading", { level: 1 })
          ? "Heading 1"
          : activeEditor?.isActive("heading", { level: 2 })
            ? "Heading 2"
            : activeEditor?.isActive("heading", { level: 3 })
              ? "Heading 3"
              : activeEditor?.isActive("heading", { level: 4 })
                ? "Heading 4"
                : "Normal",
        hasHeadingUnderline: Boolean(
          activeEditor?.isActive("heading", { level: 1 }) ||
            activeEditor?.isActive("heading", { level: 2 })
        ),
        bold: Boolean(activeEditor?.isActive("bold")),
        italic: Boolean(activeEditor?.isActive("italic")),
        underline: Boolean(activeEditor?.isActive("underline")),
        strike: Boolean(activeEditor?.isActive("strike")),
        code: Boolean(activeEditor?.isActive("code")),
        alignLeft: Boolean(activeEditor?.isActive({ textAlign: "left" })),
        alignCenter: Boolean(activeEditor?.isActive({ textAlign: "center" })),
        alignRight: Boolean(activeEditor?.isActive({ textAlign: "right" })),
        bulletList: Boolean(activeEditor?.isActive("bulletList")),
        orderedList: Boolean(activeEditor?.isActive("orderedList")),
        taskList: Boolean(activeEditor?.isActive("taskList")),
        blockquote: Boolean(activeEditor?.isActive("blockquote")),
        codeBlock: Boolean(activeEditor?.isActive("codeBlock")),
        inTable: Boolean(activeEditor?.isActive("table")),
        tableRowSize: tableRowSizeRef.current,
        tableBorderColor: tableBorderColorRef.current,
        hasLink: Boolean(activeEditor?.isActive("link")),
        currentLinkHref: String(activeEditor?.getAttributes("link").href ?? ""),
      };
      const serialized = JSON.stringify(nextState);
      if (serialized === lastFormatStateJsonRef.current) return;
      lastFormatStateJsonRef.current = serialized;
      onFormatStateChangeRef.current?.(nextState);
    },
    []
  );

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        undoRedo: false,
        heading: { levels: [1, 2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            rel: "noreferrer",
            target: "_blank",
          },
        },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      TableKit.configure({
        table: { resizable: true, cellMinWidth: 64 },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
      StudioImageExtension.configure({
        inline: true,
        allowBase64: false,
      }),
      Placeholder.configure({
        placeholder:
          "Click to write your README intro or type / to insert blocks...",
      }),
      CharacterCount,
    ],
    content: markdownToEditorHtml(
      readmeConfig.advancedProfileMarkdown,
      imageUrlMap
    ),
    editorProps: {
      handleKeyDown: (_view, event) => {
        const currentSlash = slashStateRef.current;
        const items = filteredSlashRef.current;
        if (!currentSlash || items.length === 0) {
          if (currentSlash && event.key === "Escape") {
            setSlashState(null);
            return true;
          }
          return false;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setSlashIndex((i) => (i + 1) % items.length);
          return true;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setSlashIndex((i) => (i - 1 + items.length) % items.length);
          return true;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          const chosen = items[slashIndexRef.current] ?? items[0];
          if (chosen) executeSlashCommandRef.current(chosen);
          return true;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setSlashState(null);
          return true;
        }
        return false;
      },
    },
    onFocus: () => {
      onEditorFocus?.();
    },
    onUpdate: ({ editor: activeEditor }) => {
      const serialized = tiptapJsonToGithubMarkdown(activeEditor.getJSON());
      lastEmittedMarkdownRef.current = serialized;
      onUpdateFieldRef.current("advancedProfileMarkdown", serialized);
      syncFormatState(activeEditor);
    },
    onTransaction: ({ editor: activeEditor }) => {
      syncFormatState(activeEditor);
    },
    onSelectionUpdate: ({ editor: activeEditor }) => {
      syncFormatState(activeEditor);
      const { state, view } = activeEditor;
      const { $from, empty } = state.selection;
      if (!empty) {
        onEditorFocus?.();
      }
      if (!empty || $from.parent.type.spec.code) {
        setSlashState(null);
        return;
      }

      const textBefore = $from.parent.textContent.slice(0, $from.parentOffset);
      const match = textBefore.match(/(^|\s)\/([a-z0-9 ]*)$/i);
      if (!match) {
        setSlashState(null);
        return;
      }

      const slashOffsetInParent = (match.index ?? 0) + match[1].length;
      const fromPos = $from.start() + slashOffsetInParent;
      const toPos = $from.pos;
      try {
        const coords = view.coordsAtPos(toPos);
        setSlashState({
          from: fromPos,
          to: toPos,
          query: match[2],
          top: Math.min(window.innerHeight - 320, coords.bottom + 8),
          left: Math.min(window.innerWidth - 280, Math.max(16, coords.left)),
        });
        setSlashIndex(0);
      } catch {
        setSlashState(null);
      }
    },
  });

  useEffect(() => {
    syncFormatState(editor);
  }, [editor, viewMode, tableRowSize, tableBorderColor, syncFormatState]);

  useEffect(() => {
    executeSlashCommandRef.current = (item: SlashItem) => {
      if (!editor) return;
      const slash = slashStateRef.current;
      if (slash) {
        editor
          .chain()
          .focus()
          .deleteRange({ from: slash.from, to: slash.to })
          .run();
      } else {
        editor.chain().focus().run();
      }
      setSlashState(null);

      switch (item.id) {
        case "heading":
          editor.chain().focus().toggleHeading({ level: 2 }).run();
          break;
        case "paragraph":
          editor.chain().focus().setParagraph().run();
          break;
        case "bulletList":
          editor.chain().focus().toggleBulletList().run();
          break;
        case "orderedList":
          editor.chain().focus().toggleOrderedList().run();
          break;
        case "taskList":
          editor.chain().focus().toggleTaskList().run();
          break;
        case "quote":
          editor.chain().focus().toggleBlockquote().run();
          break;
        case "codeBlock":
          editor.chain().focus().toggleCodeBlock().run();
          break;
        case "table":
          editor
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
            .run();
          break;
        case "divider":
          editor.chain().focus().setHorizontalRule().run();
          break;
        case "image":
          setEditorImageOpen(true);
          break;
        case "emoji":
          editor.chain().focus().insertContent("👋").run();
          break;
        case "stackGroup": {
          const id = onAddStackCard(
            `Stack group ${readmeConfig.stackCards.length + 1}`
          );
          onSelectPart("stack", id);
          break;
        }
        case "linksRow":
          onUpdateReadmeField("showLinksRow", true);
          onSelectPart("links");
          break;
        case "snippet":
          editor
            .chain()
            .focus()
            .insertContent(
              markdownToEditorHtml(
                [
                  "- Building open source developer tools",
                  "- Learning distributed systems",
                  "- Connect via GitHub or Email",
                ].join("\n"),
                imageUrlMap
              )
            )
            .run();
          break;
      }
    };
  }, [
    editor,
    imageUrlMap,
    onAddStackCard,
    onSelectPart,
    onUpdateReadmeField,
    readmeConfig.stackCards.length,
  ]);

  useEffect(() => {
    if (!editor) return;
    if (
      readmeConfig.advancedProfileMarkdown === lastEmittedMarkdownRef.current
    ) {
      return;
    }
    lastEmittedMarkdownRef.current = readmeConfig.advancedProfileMarkdown;
    editor.commands.setContent(
      markdownToEditorHtml(readmeConfig.advancedProfileMarkdown, imageUrlMap),
      { emitUpdate: false }
    );
  }, [editor, readmeConfig.advancedProfileMarkdown, imageUrlMap]);

  const scrollToCanvasPart = (part: CustomizePartId) => {
    const container = canvasScrollRef.current;
    if (!container) return;
    const selector =
      part === "header" || part === "about"
        ? `[data-canvas-section="intro"]`
        : `[data-canvas-section="${part}"]`;
    const scrollTarget = (block: ScrollLogicalPosition = "nearest") => {
      const target = container.querySelector<HTMLElement>(selector);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block });
        return true;
      }
      return false;
    };
    if (!scrollTarget("nearest")) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          scrollTarget("center");
        });
      });
    }
  };

  const stage = getEvolutionStage(creatureConfig.commits);
  const meta = getCreatureMeta(creatureConfig.creature);
  const viewLabel = getViewDisplayLabel(
    creatureConfig.creature,
    creatureConfig.view
  );
  const visibleLanguages = getVisibleLanguages(creatureConfig);
  const username = creatureConfig.username.trim() || "your-username";
  const enabledLinks = readmeConfig.actionLinks.filter(
    (l) => l.enabled && l.label.trim()
  );

  const displayName = snapshot?.displayName || username;
  const statusBio = snapshot?.bio || "";
  const location = snapshot?.location || "";
  const company = snapshot?.company || "";
  const website = snapshot?.website || "";
  const derived = derivePalette(creatureConfig);

  const isMinimal = readmeConfig.templateId === "minimal-header";
  const isMarkerOnly = readmeConfig.templateId === "auto-evolve-block";
  const bannerWidthPx = Math.min(
    848,
    Math.max(320, readmeConfig.imageWidth || 760)
  );
  const customBannerWidthPx = Math.min(
    848,
    Math.max(320, readmeConfig.customBannerWidth || 760)
  );
  const customBannerAlign = readmeConfig.customBannerAlign || "center";

  const intrinsicWidth = showSidebar ? 1200 : 880;
  const zoomPct = Math.round(fitZoom * 100);

  useEffect(() => {
    onZoomPctChange?.(zoomPct);
  }, [zoomPct, onZoomPctChange]);

  const debouncedMarkdown = useDebouncedValue(readmeMarkdown, 90);

  const words = editor?.storage.characterCount?.words() ?? 0;
  const chars = editor?.storage.characterCount?.characters() ?? 0;
  const linesCount = readmeConfig.advancedProfileMarkdown
    ? readmeConfig.advancedProfileMarkdown.split(/\r?\n/).length
    : 0;

  const handleCopy = async (id: string, content: string) => {
    await copyToClipboard(content);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === id ? null : curr));
    }, 1600);
  };

  const handleExportWebP = useCallback(async () => {
    const cfg = creatureConfigRef.current;
    webpBusyRef.current = true;
    onExportBusyChange?.({ webp: true, gif: gifBusyRef.current });
    try {
      const sprite = await loadCreatureSprite(
        getSpriteKey(cfg.creature, cfg.view)
      );
      const blob = await encodeAnimatedWebPFromCreature(cfg, sprite);
      downloadBlobFile("creature.webp", blob);
    } finally {
      webpBusyRef.current = false;
      onExportBusyChange?.({ webp: false, gif: gifBusyRef.current });
    }
  }, [onExportBusyChange]);

  const handleExportGif = useCallback(async () => {
    const cfg = creatureConfigRef.current;
    gifBusyRef.current = true;
    onExportBusyChange?.({ webp: webpBusyRef.current, gif: true });
    try {
      const sprite = await loadCreatureSprite(
        getSpriteKey(cfg.creature, cfg.view)
      );
      const blob = await encodeAnimatedGifFromCreature(cfg, sprite);
      downloadBlobFile("creature.gif", blob);
    } finally {
      gifBusyRef.current = false;
      onExportBusyChange?.({ webp: webpBusyRef.current, gif: false });
    }
  }, [onExportBusyChange]);

  const handleApplyTemplate = (
    templateMarkdown: string,
    applyMode: "replace" | "append"
  ) => {
    const nextMd =
      applyMode === "append" && readmeConfig.advancedProfileMarkdown.trim()
        ? `${readmeConfig.advancedProfileMarkdown.trim()}\n\n${templateMarkdown}`
        : templateMarkdown;
    onUpdateReadmeField("showIntroSection", true);
    onUpdateReadmeField("advancedProfileMarkdown", nextMd);
    if (editor) {
      editor
        .chain()
        .focus()
        .setContent(markdownToEditorHtml(nextMd, imageUrlMap))
        .run();
    }
    onShowUndoToast("Template applied");
  };

  const handleToggleHeadingUnderline = useCallback(() => {
    if (!editor) return;
    if (
      editor.isActive("heading", { level: 1 }) ||
      editor.isActive("heading", { level: 2 })
    ) {
      editor.chain().focus().setHeading({ level: 3 }).run();
    } else {
      editor.chain().focus().setHeading({ level: 2 }).run();
    }
  }, [editor]);

  const insertBlockAction = useCallback(
    (action: InsertBlockAction) => {
      if (action === "image") {
        onUpdateReadmeField("showIntroSection", true);
        setEditorImageOpen(true);
        return;
      }
      if (action === "stackGroup") {
        const newId = onAddStackCard("Tech stack");
        onSelectPart("stack", newId);
        return;
      }
      if (action === "linkButtons") {
        onAddSection("links");
        onSelectPart("links");
        return;
      }
      if (action === "creatureBanner") {
        onAddSection("creature");
        onSelectPart("creature");
        return;
      }
      onUpdateReadmeField("showIntroSection", true);
      onViewModeChange("visual");
      if (!editor) return;
      const applyHeading = (level: 1 | 2 | 3 | 4) => {
        const { from, to, empty, $from, $to } = editor.state.selection;
        if (
          !empty &&
          $from.sameParent($to) &&
          (from > $from.start() || to < $to.end())
        ) {
          const splitStart = from > $from.start();
          const splitEnd = to < $to.end();
          editor
            .chain()
            .focus()
            .command(({ tr }) => {
              if (splitEnd) tr.split(to);
              if (splitStart) tr.split(from);
              return true;
            })
            .setTextSelection(splitStart ? from + 2 : from)
            .setHeading({ level })
            .run();
          return;
        }
        editor.chain().focus().toggleHeading({ level }).run();
      };
      const chain = editor.chain().focus();
      switch (action) {
        case "h1":
          applyHeading(1);
          break;
        case "h2":
          applyHeading(2);
          break;
        case "h3":
          applyHeading(3);
          break;
        case "paragraph":
          chain.setParagraph().run();
          break;
        case "quote":
          chain.toggleBlockquote().run();
          break;
        case "bulletList":
          chain.toggleBulletList().run();
          break;
        case "orderedList":
          chain.toggleOrderedList().run();
          break;
        case "taskList":
          chain.toggleTaskList().run();
          break;
        case "table":
          chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
          break;
        case "divider":
          chain.setHorizontalRule().run();
          break;
        case "link":
          onEditorFocus?.();
          break;
        case "codeBlock":
          chain.toggleCodeBlock().run();
          break;
      }
    },
    [
      editor,
      onAddSection,
      onAddStackCard,
      onEditorFocus,
      onSelectPart,
      onUpdateReadmeField,
      onViewModeChange,
    ]
  );

  const insertSnippetByIdAction = useCallback(
    (snippetId: "status" | "roadmap" | "visitors") => {
      onUpdateReadmeField("showIntroSection", true);
      onViewModeChange("visual");
      const activeUser =
        creatureConfigRef.current.username.trim() || "your-username";
      if (snippetId === "status") {
        editor
          ?.chain()
          .focus()
          .insertContent(
            markdownToEditorHtml(
              [
                "- Currently building open source web tools",
                "- Learning distributed systems",
                "- Reach me through GitHub or Email",
              ].join("\n"),
              imageUrlMap
            )
          )
          .run();
      } else if (snippetId === "roadmap") {
        editor
          ?.chain()
          .focus()
          .insertContent(
            markdownToEditorHtml(
              [
                "- [x] Shipped v1.0 open source release",
                "- [ ] Exploring distributed systems",
              ].join("\n"),
              imageUrlMap
            )
          )
          .run();
      } else {
        editor
          ?.chain()
          .focus()
          .insertContent(
            markdownToEditorHtml(
              `![Profile views](https://komarev.com/ghpvc/?username=${encodeURIComponent(activeUser)}&color=58D6B0&style=for-the-badge)`,
              imageUrlMap
            )
          )
          .run();
      }
    },
    [editor, imageUrlMap, onUpdateReadmeField, onViewModeChange]
  );

  useImperativeHandle(
    ref,
    () => ({
      insertToken: (token: string) => {
        onUpdateReadmeField("showIntroSection", true);
        onViewModeChange("visual");
        editor?.chain().focus().insertContent(token).run();
      },
      insertSnippet: (markdown: string) => {
        onUpdateReadmeField("showIntroSection", true);
        onViewModeChange("visual");
        editor
          ?.chain()
          .focus()
          .insertContent(markdownToEditorHtml(markdown, imageUrlMap))
          .run();
      },
      insertSnippetById: insertSnippetByIdAction,
      insertBlock: insertBlockAction,
      insertEmoji: (emoji: string) => {
        onUpdateReadmeField("showIntroSection", true);
        onViewModeChange("visual");
        editor?.chain().focus().insertContent(emoji).run();
      },
      openTemplates: () => setTemplatesOpen(true),
      openEditorImageStudio: () => setEditorImageOpen(true),
      scrollToPart: scrollToCanvasPart,
      exportWebP: handleExportWebP,
      exportGif: handleExportGif,
      getFormatActions: () => ({
        setParagraph: () => editor?.chain().focus().setParagraph().run(),
        toggleHeading: (level: 1 | 2 | 3 | 4) => {
          if (!editor) return;
          const { from, to, empty, $from, $to } = editor.state.selection;
          if (
            !empty &&
            $from.sameParent($to) &&
            (from > $from.start() || to < $to.end())
          ) {
            const splitStart = from > $from.start();
            const splitEnd = to < $to.end();
            editor
              .chain()
              .focus()
              .command(({ tr }) => {
                if (splitEnd) tr.split(to);
                if (splitStart) tr.split(from);
                return true;
              })
              .setTextSelection(splitStart ? from + 2 : from)
              .setHeading({ level })
              .run();
            return;
          }
          editor.chain().focus().toggleHeading({ level }).run();
        },
        toggleHeadingUnderline: handleToggleHeadingUnderline,
        toggleBold: () => editor?.chain().focus().toggleBold().run(),
        toggleItalic: () => editor?.chain().focus().toggleItalic().run(),
        toggleUnderline: () => editor?.chain().focus().toggleUnderline().run(),
        toggleStrike: () => editor?.chain().focus().toggleStrike().run(),
        toggleCode: () => editor?.chain().focus().toggleCode().run(),
        clearFormatting: () =>
          editor?.chain().focus().unsetAllMarks().clearNodes().run(),
        setAlign: (align: "left" | "center" | "right") =>
          editor?.chain().focus().setTextAlign(align).run(),
        toggleBulletList: () =>
          editor?.chain().focus().toggleBulletList().run(),
        toggleOrderedList: () =>
          editor?.chain().focus().toggleOrderedList().run(),
        toggleTaskList: () => editor?.chain().focus().toggleTaskList().run(),
        toggleBlockquote: () =>
          editor?.chain().focus().toggleBlockquote().run(),
        toggleCodeBlock: () => editor?.chain().focus().toggleCodeBlock().run(),
        applyLink: (url: string) => {
          const normalized = normalizeInputUrl(url);
          if (normalized) {
            editor
              ?.chain()
              .focus()
              .extendMarkRange("link")
              .setLink({ href: normalized })
              .run();
          }
        },
        removeLink: () => editor?.chain().focus().unsetLink().run(),
        addTableRow: () => editor?.chain().focus().addRowAfter().run(),
        deleteTableRow: () => editor?.chain().focus().deleteRow().run(),
        addTableColumn: () => editor?.chain().focus().addColumnAfter().run(),
        deleteTableColumn: () => editor?.chain().focus().deleteColumn().run(),
        deleteTable: () => editor?.chain().focus().deleteTable().run(),
        setTableColumnWidth: (width: number | null) =>
          editor
            ?.chain()
            .focus()
            .command(({ tr, state }) => {
              const { $from } = state.selection;
              let tableDepth = -1;
              let rowDepth = -1;
              let cellDepth = -1;
              for (let d = $from.depth; d > 0; d--) {
                const name = $from.node(d).type.name;
                if (
                  cellDepth === -1 &&
                  (name === "tableCell" || name === "tableHeader")
                ) {
                  cellDepth = d;
                } else if (rowDepth === -1 && name === "tableRow") {
                  rowDepth = d;
                } else if (tableDepth === -1 && name === "table") {
                  tableDepth = d;
                  break;
                }
              }
              if (tableDepth === -1 || rowDepth === -1 || cellDepth === -1) {
                return false;
              }
              const targetColIndex = $from.index(rowDepth);
              const tableNode = $from.node(tableDepth);
              const tableStart = $from.start(tableDepth);
              let rowOffset = tableStart;
              tableNode.forEach((rowNode) => {
                let cellOffset = rowOffset + 1;
                rowNode.forEach((cellNode, _offset, colIdx) => {
                  if (colIdx === targetColIndex) {
                    tr.setNodeMarkup(cellOffset, undefined, {
                      ...cellNode.attrs,
                      colwidth: width ? [width] : null,
                    });
                  }
                  cellOffset += cellNode.nodeSize;
                });
                rowOffset += rowNode.nodeSize;
              });
              return true;
            })
            .run(),
        setTableRowSize,
        setTableBorderColor,
      }),
    }),
    [
      editor,
      handleExportGif,
      handleExportWebP,
      handleToggleHeadingUnderline,
      imageUrlMap,
      insertBlockAction,
      insertSnippetByIdAction,
      onUpdateReadmeField,
      onViewModeChange,
    ]
  );

  // Determine ordered visible sections
  const sectionOrder = useMemo(
    () => normalizeSectionOrder(readmeConfig.sectionOrder),
    [readmeConfig.sectionOrder]
  );

  const visibleSectionIds = useMemo(() => {
    if (isMarkerOnly) {
      return readmeConfig.showCreatureBanner !== false ? (["creature"] as ReadmeSectionId[]) : [];
    }
    return sectionOrder.filter((id) => {
      switch (id) {
        case "intro":
          return readmeConfig.showIntroSection !== false;
        case "stack":
          return (
            !isMinimal &&
            readmeConfig.stackCards.some((c) => c.visible !== false)
          );
        case "links":
          return (
            !isMinimal &&
            readmeConfig.showLinksRow !== false &&
            enabledLinks.length > 0
          );
        case "creature":
          return readmeConfig.showCreatureBanner !== false;
        case "stats":
          return !isMinimal && Boolean(readmeConfig.includeStatsTable);
        case "terminal":
          return !isMinimal && Boolean(readmeConfig.terminalCard?.enabled);
      }
    });
  }, [
    enabledLinks.length,
    isMarkerOnly,
    isMinimal,
    readmeConfig.includeStatsTable,
    readmeConfig.showCreatureBanner,
    readmeConfig.showIntroSection,
    readmeConfig.showLinksRow,
    readmeConfig.stackCards,
    readmeConfig.terminalCard?.enabled,
    sectionOrder,
  ]);

  const hiddenSectionIds = useMemo(() => {
    const visibleSet = new Set(visibleSectionIds);
    return sectionOrder.filter((id) => !visibleSet.has(id));
  }, [sectionOrder, visibleSectionIds]);

  const latestSectionRefs = useRef({
    sectionOrder,
    onReorderSections,
  });
  useEffect(() => {
    latestSectionRefs.current = { sectionOrder, onReorderSections };
  });

  // Pointer-based section drag-and-drop reordering on canvas
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const pending = sectionPendingRef.current;
      const active = sectionDragRef.current;
      if (pending && !active) {
        if (
          Math.hypot(
            event.clientX - pending.startX,
            event.clientY - pending.startY
          ) < 6
        ) {
          return;
        }
        const initial: SectionDragState = {
          sectionId: pending.sectionId,
          fromIndex: pending.fromIndex,
          targetIndex: pending.fromIndex,
          x: event.clientX,
          y: event.clientY,
        };
        sectionDragRef.current = initial;
        setSectionDrag(initial);
        return;
      }
      if (!active) return;
      const cx = event.clientX;
      const cy = event.clientY;
      if (sectionGhostRef.current) {
        sectionGhostRef.current.style.transform = `translate3d(${cx + 14}px, ${cy + 14}px, 0)`;
      }
      if (sectionRafRef.current !== null) return;
      sectionRafRef.current = window.requestAnimationFrame(() => {
        sectionRafRef.current = null;
        const curr = sectionDragRef.current;
        if (!curr) return;
        const nodes = document.querySelectorAll<HTMLElement>(
          "[data-readme-section-wrapper]"
        );
        let bestIdx = curr.targetIndex;
        let bestDist = Infinity;
        nodes.forEach((node) => {
          const orderIdxStr = node.dataset.sectionOrderIndex;
          if (orderIdxStr === undefined) return;
          const idx = Number(orderIdxStr);
          const rect = node.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          const dist = Math.abs(cy - midY);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
          }
        });
        if (bestIdx !== curr.targetIndex) {
          const updated = { ...curr, targetIndex: bestIdx };
          sectionDragRef.current = updated;
          setSectionDrag(updated);
        }
      });
    };

    const handlePointerUp = () => {
      if (sectionRafRef.current !== null) {
        window.cancelAnimationFrame(sectionRafRef.current);
        sectionRafRef.current = null;
      }
      sectionPendingRef.current = null;
      const finished = sectionDragRef.current;
      if (!finished) return;
      sectionDragRef.current = null;
      setSectionDrag(null);
      if (finished.fromIndex !== finished.targetIndex) {
        latestSectionRefs.current.onReorderSections(
          finished.fromIndex,
          finished.targetIndex
        );
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      if (sectionRafRef.current !== null) {
        window.cancelAnimationFrame(sectionRafRef.current);
      }
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  const handlePaletteDrop = (e: React.DragEvent) => {
    const raw = e.dataTransfer.getData(DIRTYREADME_BLOCK_MIME);
    if (!raw) return;
    e.preventDefault();
    setPaletteDragOver(false);
    try {
      const payload = JSON.parse(raw) as CanvasDropPayload;
      if (payload.kind === "block") {
        insertBlockAction(payload.action);
      } else if (payload.kind === "snippet") {
        insertSnippetByIdAction(payload.snippetId);
      } else if (payload.kind === "token") {
        onUpdateReadmeField("showIntroSection", true);
        onViewModeChange("visual");
        editor?.chain().focus().insertContent(payload.token).run();
      }
    } catch {
      // Ignore malformed drop payloads
    }
  };

  const tableRowPadding =
    tableRowSize === "compact"
      ? "4px"
      : tableRowSize === "spacious"
        ? "11px"
        : tableRowSize === "tall"
          ? "16px"
          : "6px";

  const isBlankCanvas =
    visibleSectionIds.length === 0 ||
    (visibleSectionIds.length === 1 &&
      visibleSectionIds[0] === "intro" &&
      readmeConfig.advancedProfileMarkdown.trim() === "" &&
      readmeConfig.stackCards.filter((c) => c.visible !== false).length === 0 &&
      enabledLinks.length === 0 &&
      readmeConfig.showCreatureBanner === false &&
      !readmeConfig.includeStatsTable &&
      !readmeConfig.terminalCard?.enabled);

  const renderSectionToolbar = (
    secId: ReadmeSectionId,
    orderIdx: number,
    visIdx: number,
    totalVis: number,
    onEditClick: () => void
  ) => (
    <div
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-none absolute -top-3.5 left-3 right-3 z-20 flex items-center justify-between gap-2 opacity-0 transition-opacity duration-150 group-hover/sec:pointer-events-auto group-hover/sec:opacity-100 group-focus-within/sec:pointer-events-auto group-focus-within/sec:opacity-100"
    >
      <button
        type="button"
        aria-label={`Drag ${SECTION_LABELS[secId]} section to reorder`}
        title="Drag to reorder section"
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          sectionPendingRef.current = {
            sectionId: secId,
            fromIndex: orderIdx,
            startX: e.clientX,
            startY: e.clientY,
          };
        }}
        className="inline-flex h-6 cursor-grab items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2 text-[11px] font-medium text-[var(--text-2)] shadow-[var(--shadow-float)] hover:text-[var(--text)] active:cursor-grabbing"
      >
        <GripVertical className="size-3" />
        <span>{SECTION_LABELS[secId]}</span>
      </button>

      <div className="flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-0.5 shadow-[var(--shadow-float)]">
        <button
          type="button"
          onClick={onEditClick}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          <Edit3 className="size-3" />
          <span>Edit</span>
        </button>

        {visIdx > 0 && (
          <button
            type="button"
            aria-label={`Move ${SECTION_LABELS[secId]} up`}
            onClick={() => {
              const prevSecId = visibleSectionIds[visIdx - 1];
              const targetOrderIdx = sectionOrder.indexOf(prevSecId);
              if (targetOrderIdx !== -1) {
                onReorderSections(orderIdx, targetOrderIdx);
              }
            }}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
          >
            <ArrowUp className="size-3" />
          </button>
        )}

        {visIdx < totalVis - 1 && (
          <button
            type="button"
            aria-label={`Move ${SECTION_LABELS[secId]} down`}
            onClick={() => {
              const nextSecId = visibleSectionIds[visIdx + 1];
              const targetOrderIdx = sectionOrder.indexOf(nextSecId);
              if (targetOrderIdx !== -1) {
                onReorderSections(orderIdx, targetOrderIdx);
              }
            }}
            className="flex size-6 cursor-pointer items-center justify-center rounded-full text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
          >
            <ArrowDown className="size-3" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleSectionVisibility(secId, false)}
          aria-label={`Hide ${SECTION_LABELS[secId]}`}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
        >
          <EyeOff className="size-3" />
        </button>
      </div>
    </div>
  );

  const readmeBoxContent = (isModalFullscreen: boolean) => {
    const innerContent = (
      <div
        data-gh-theme={githubTheme}
        style={
          {
            "--gh-table-cell-py": tableRowPadding,
            ...(tableBorderColor
              ? { "--gh-table-border": tableBorderColor }
              : {}),
          } as React.CSSProperties
        }
        className={cn(
          "grid items-start",
          !isModalFullscreen && widthMode === "fit-pane"
            ? "w-full grid-cols-1"
            : showSidebar && !isModalFullscreen
              ? "w-[1200px] grid-cols-[296px_880px] gap-6"
              : "w-full max-w-[880px] grid-cols-1"
        )}
      >
        {/* Optional Read-only GitHub Sidebar */}
        {showSidebar && !isModalFullscreen && (
          <aside className="flex w-[296px] flex-col gap-4 rounded-[12px] border border-[var(--gh-border)] bg-[var(--gh-bg)] p-4 text-[var(--gh-text)]">
            {snapshot?.avatarUrl ? (
              <img
                src={snapshot.avatarUrl}
                alt={displayName}
                className="size-64 max-w-full rounded-full border border-[var(--gh-border)] object-cover"
              />
            ) : (
              <div className="studio-mono flex size-24 items-center justify-center rounded-full border border-[var(--gh-border)] bg-[var(--gh-surface)] text-xl font-semibold text-[var(--gh-text)]">
                {displayName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="flex flex-col">
              <div className="text-[20px] leading-snug font-semibold text-[var(--gh-text)]">
                {displayName}
              </div>
              <div className="text-[16px] font-light text-[var(--gh-muted)]">
                {username}
              </div>
            </div>

            {statusBio && (
              <p className="text-[14px] leading-5 text-[var(--gh-text)]">
                {resolveDynamicTokens(statusBio, creatureConfig)}
              </p>
            )}

            <a
              href="https://github.com/settings/profile"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[6px] border border-[var(--gh-border)] bg-[var(--gh-surface)] text-[13px] font-medium text-[var(--gh-text)] transition-opacity duration-150 hover:opacity-85"
            >
              <span>Edit on GitHub</span>
              <ExternalLink className="size-3.5 text-[var(--gh-muted)]" />
            </a>

            <div className="flex flex-col gap-1.5 text-[13px] text-[var(--gh-muted)]">
              {company && (
                <div className="flex items-center gap-2">
                  <Building2 className="size-4 shrink-0" />
                  <span className="truncate">{company}</span>
                </div>
              )}

              {location && (
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 shrink-0" />
                  <span className="truncate">{location}</span>
                </div>
              )}

              {website && (
                <div className="flex items-center gap-2">
                  <Link2 className="size-4 shrink-0" />
                  <span
                    className="truncate"
                    style={{ color: "var(--gh-link)" }}
                  >
                    {website.replace(/^https?:\/\//, "")}
                  </span>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Authentic 848px GitHub README Box */}
        <div
          className={cn(
            "overflow-hidden rounded-[12px] border border-[var(--gh-border)] bg-[var(--gh-bg)] text-[var(--gh-text)]",
            !isModalFullscreen && widthMode === "fit-pane"
              ? "w-full"
              : "w-[880px]"
          )}
        >
          <div className="flex items-center justify-between border-b border-[var(--gh-border)] bg-[var(--gh-surface)] px-4 py-2 text-[12px] text-[var(--gh-muted)]">
            <span className="studio-mono font-medium text-[var(--gh-text)]">
              {username}/README.md
            </span>
            <span className="tabular-nums">
              {!isModalFullscreen && widthMode === "fit-pane"
                ? "Fluid width"
                : "GitHub 848px"}
            </span>
          </div>

          <div className="px-2 py-4 sm:px-3">
            <div
              className={cn(
                "flex flex-col gap-5",
                !isModalFullscreen && widthMode === "fit-pane"
                  ? "w-full"
                  : "mx-auto w-full max-w-[848px]"
              )}
            >
              {/* Blank / Start-from-Scratch One-by-One Guided Builder */}
              {!isMarkerOnly && isBlankCanvas && (
                <div className="flex flex-col items-center justify-center gap-5 rounded-[16px] border border-dashed border-[var(--gh-border)] px-6 py-10 text-center">
                  <div className="flex flex-col gap-1.5">
                    <div className="text-[17px] font-semibold text-[var(--gh-text)]">
                      Build your README one section at a time
                    </div>
                    <p className="mx-auto max-w-md text-[13px] text-[var(--gh-muted)]">
                      Pick the first block to add to your blank canvas, or load a template to customize right away.
                    </p>
                  </div>

                  <div className="grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        {
                          id: "intro" as const,
                          title: "1. Header & About",
                          desc: "Name, role, bio, and custom markdown",
                          icon: FileText,
                        },
                        {
                          id: "stack" as const,
                          title: "2. Tech Stack",
                          desc: "202+ draggable skill badges",
                          icon: Layers,
                        },
                        {
                          id: "links" as const,
                          title: "3. Social Links",
                          desc: "GitHub, portfolio, X, email buttons",
                          icon: Link2,
                        },
                        {
                          id: "creature" as const,
                          title: "4. Creature or Banner",
                          desc: "Evolving pixel creature or custom WebP",
                          icon: Sparkles,
                        },
                        {
                          id: "stats" as const,
                          title: "5. Activity Stats",
                          desc: "Live commit & language summary table",
                          icon: BarChart3,
                        },
                        {
                          id: "terminal" as const,
                          title: "6. Terminal Profile Card",
                          desc: "Neofetch SVG card with ASCII photo or creature",
                          icon: Terminal,
                        },
                      ] as const
                    ).map((step) => {
                      const StepIcon = step.icon;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => {
                            onAddSection(step.id);
                            onSelectPart(
                              step.id === "intro"
                                ? "header"
                                : step.id === "stats"
                                  ? "creature"
                                  : step.id
                            );
                          }}
                          className="flex cursor-pointer items-center gap-3 rounded-[12px] border border-[var(--gh-border)] bg-[var(--gh-surface)] p-3 text-left transition-transform duration-150 hover:-translate-y-0.5"
                        >
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--gh-bg)] text-[var(--gh-link)]">
                            <StepIcon className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[var(--gh-text)]">
                              {step.title}
                            </div>
                            <div className="truncate text-[11px] text-[var(--gh-muted)]">
                              {step.desc}
                            </div>
                          </div>
                          <Plus className="size-4 shrink-0 text-[var(--gh-muted)]" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <StudioButton
                      variant="primary"
                      size="sm"
                      pill
                      onClick={() => setTemplatesOpen(true)}
                    >
                      <LayoutTemplate />
                      <span>Browse templates</span>
                    </StudioButton>
                    <StudioButton
                      variant="secondary"
                      size="sm"
                      pill
                      onClick={onRestoreStarter}
                    >
                      <Sparkles />
                      <span>Load starter README</span>
                    </StudioButton>
                    <StudioButton
                      variant="ghost"
                      size="sm"
                      pill
                      onClick={() => onFocusAddToReadme?.()}
                    >
                      <Plus />
                      <span>Open blocks palette</span>
                    </StudioButton>
                  </div>
                </div>
              )}

              {/* Ordered Sections */}
              {visibleSectionIds.map((secId, visIdx) => {
                const orderIdx = sectionOrder.indexOf(secId);
                const isDraggingThis = sectionDrag?.sectionId === secId;
                const isDropTarget =
                  sectionDrag &&
                  sectionDrag.sectionId !== secId &&
                  sectionDrag.targetIndex === orderIdx;

                if (secId === "intro" && !isMarkerOnly) {
                  return (
                    <div
                      key="intro"
                      data-readme-section-wrapper="intro"
                      data-section-order-index={orderIdx}
                      className={cn(
                        "group/sec relative rounded-[12px] transition-all duration-150",
                        isDraggingThis && "opacity-45",
                        isDropTarget && "ring-2 ring-[var(--ember)]"
                      )}
                    >
                      {!isModalFullscreen &&
                        renderSectionToolbar(
                          "intro",
                          orderIdx,
                          visIdx,
                          visibleSectionIds.length,
                          () => onSelectPart("header")
                        )}

                      <div
                        data-canvas-section="intro"
                        onClick={() => {
                          if (activePart !== "header" && activePart !== "about") {
                            onSelectPart("about");
                          }
                        }}
                        className={cn(
                          "gh-markdown-body rounded-[10px] px-2 py-1 transition-colors duration-150",
                          (activePart === "header" || activePart === "about") &&
                            "bg-[var(--gh-surface)]/45"
                        )}
                      >
                        {editor && (
                          <BubbleMenu
                            editor={editor}
                            options={BUBBLE_MENU_OPTIONS}
                            appendTo={getBubbleMenuContainer}
                            updateDelay={100}
                            shouldShow={shouldShowBubbleMenu}
                            className="z-50 flex flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-1 text-[var(--text)] shadow-[var(--shadow-float)]"
                          >
                            {editor.isActive("image") &&
                            String(
                              editor.getAttributes("image").src ?? ""
                            ).includes("komarev.com/ghpvc") ? (
                              <div className="flex items-center gap-1.5 px-1.5 py-0.5">
                                <span className="text-[11px] font-medium text-[var(--text-2)]">
                                  Color
                                </span>
                                {[
                                  "58D6B0",
                                  "3B82F6",
                                  "F28C4B",
                                  "A78BFA",
                                  "EF4444",
                                  "18181B",
                                ].map((hex) => {
                                  const currentSrc = String(
                                    editor.getAttributes("image").src ?? ""
                                  );
                                  const active = currentSrc
                                    .toUpperCase()
                                    .includes(`color=${hex}`);
                                  return (
                                    <button
                                      key={hex}
                                      type="button"
                                      aria-label={`Set visitor counter color #${hex}`}
                                      onClick={() => {
                                        const nextSrc = currentSrc.includes(
                                          "color="
                                        )
                                          ? currentSrc.replace(
                                              /color=[0-9a-fA-F]+/i,
                                              `color=${hex}`
                                            )
                                          : `${currentSrc}&color=${hex}`;
                                        editor
                                          .chain()
                                          .focus()
                                          .updateAttributes("image", {
                                            src: nextSrc,
                                          })
                                          .run();
                                      }}
                                      style={{ backgroundColor: `#${hex}` }}
                                      className={cn(
                                        "size-5 cursor-pointer rounded-full transition-transform hover:scale-110",
                                        active &&
                                          "ring-2 ring-[var(--text)] ring-offset-1 ring-offset-[var(--surface)]"
                                      )}
                                    />
                                  );
                                })}
                                <label className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[6px] bg-[var(--surface-2)] px-1.5 text-[11px] text-[var(--text)]">
                                  <input
                                    type="color"
                                    aria-label="Custom visitor counter color"
                                    defaultValue="#58D6B0"
                                    onChange={(e) => {
                                      const hex = e.target.value
                                        .replace("#", "")
                                        .toUpperCase();
                                      const currentSrc = String(
                                        editor.getAttributes("image").src ?? ""
                                      );
                                      const nextSrc = currentSrc.includes(
                                        "color="
                                      )
                                        ? currentSrc.replace(
                                            /color=[0-9a-fA-F]+/i,
                                            `color=${hex}`
                                          )
                                        : `${currentSrc}&color=${hex}`;
                                      editor
                                        .chain()
                                        .focus()
                                        .updateAttributes("image", {
                                          src: nextSrc,
                                        })
                                        .run();
                                    }}
                                    className="size-4 cursor-pointer border-0 bg-transparent p-0"
                                  />
                                </label>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    editor.chain().focus().setParagraph().run()
                                  }
                                  className={cn(
                                    "h-7 cursor-pointer rounded-[6px] px-2 text-[12px] font-medium transition-colors duration-150",
                                    editor.isActive("paragraph")
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  Text
                                </button>
                                {([1, 2, 3] as const).map((lvl) => (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() =>
                                      editor
                                        .chain()
                                        .focus()
                                        .toggleHeading({ level: lvl })
                                        .run()
                                    }
                                    className={cn(
                                      "h-7 cursor-pointer rounded-[6px] px-2 text-[12px] font-medium transition-colors duration-150",
                                      editor.isActive("heading", { level: lvl })
                                        ? "bg-[var(--surface-3)] text-[var(--text)]"
                                        : "text-[var(--text-2)] hover:text-[var(--text)]"
                                    )}
                                  >
                                    H{lvl}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  aria-label="Bubble bold"
                                  onClick={() =>
                                    editor.chain().focus().toggleBold().run()
                                  }
                                  className={cn(
                                    "flex size-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-150",
                                    editor.isActive("bold")
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  <Bold className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Bubble italic"
                                  onClick={() =>
                                    editor.chain().focus().toggleItalic().run()
                                  }
                                  className={cn(
                                    "flex size-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-150",
                                    editor.isActive("italic")
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  <Italic className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Bubble underline"
                                  onClick={() =>
                                    editor
                                      .chain()
                                      .focus()
                                      .toggleUnderline()
                                      .run()
                                  }
                                  className={cn(
                                    "flex size-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-150",
                                    editor.isActive("underline")
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  <UnderlineIcon className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Bubble strikethrough"
                                  onClick={() =>
                                    editor.chain().focus().toggleStrike().run()
                                  }
                                  className={cn(
                                    "flex size-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-150",
                                    editor.isActive("strike")
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  <Strikethrough className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Bubble inline code"
                                  onClick={() =>
                                    editor.chain().focus().toggleCode().run()
                                  }
                                  className={cn(
                                    "flex size-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-150",
                                    editor.isActive("code")
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  <Code className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Bubble link"
                                  onClick={() => {
                                    const existing = String(
                                      editor.getAttributes("link").href ?? ""
                                    );
                                    setBubbleLinkInput(existing || "https://");
                                    setBubbleLinkMode((prev) => !prev);
                                  }}
                                  className={cn(
                                    "flex size-7 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-150",
                                    editor.isActive("link") || bubbleLinkMode
                                      ? "bg-[var(--surface-3)] text-[var(--text)]"
                                      : "text-[var(--text-2)] hover:text-[var(--text)]"
                                  )}
                                >
                                  <Link2 className="size-3.5" />
                                </button>

                                {bubbleLinkMode && (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      if (!bubbleLinkInput.trim()) {
                                        editor
                                          .chain()
                                          .focus()
                                          .unsetLink()
                                          .run();
                                      } else if (
                                        isValidUrlInput(bubbleLinkInput)
                                      ) {
                                        editor
                                          .chain()
                                          .focus()
                                          .extendMarkRange("link")
                                          .setLink({
                                            href: normalizeInputUrl(
                                              bubbleLinkInput
                                            ),
                                          })
                                          .run();
                                      }
                                      setBubbleLinkMode(false);
                                    }}
                                    className="ml-1 flex items-center gap-1"
                                  >
                                    <input
                                      value={bubbleLinkInput}
                                      onChange={(e) =>
                                        setBubbleLinkInput(e.target.value)
                                      }
                                      placeholder="https://..."
                                      className="h-7 w-40 rounded-[6px] bg-[var(--surface-2)] px-2 text-[12px] text-[var(--text)] focus:outline-none"
                                    />
                                    <StudioButton
                                      type="submit"
                                      variant="primary"
                                      size="sm"
                                      className="h-7 px-2 text-[12px]"
                                    >
                                      Set
                                    </StudioButton>
                                  </form>
                                )}
                              </>
                            )}
                          </BubbleMenu>
                        )}

                        <EditorContent editor={editor} />
                      </div>
                    </div>
                  );
                }

                if (secId === "stack") {
                  return (
                    <div
                      key="stack"
                      data-readme-section-wrapper="stack"
                      data-section-order-index={orderIdx}
                      className={cn(
                        "group/sec relative rounded-[12px] transition-all duration-150",
                        isDraggingThis && "opacity-45",
                        isDropTarget && "ring-2 ring-[var(--ember)]"
                      )}
                    >
                      {!isModalFullscreen &&
                        renderSectionToolbar(
                          "stack",
                          orderIdx,
                          visIdx,
                          visibleSectionIds.length,
                          () => onSelectPart("stack")
                        )}

                      <CanvasStackSection
                        readmeConfig={readmeConfig}
                        activePart={activePart}
                        selectedStackCardId={selectedStackCardId}
                        align={readmeConfig.align}
                        onSelectGroup={(cardId) =>
                          onSelectPart("stack", cardId)
                        }
                        onAddBadgeToCard={onAddBadgeToCard}
                        onRemoveBadgeFromCard={onRemoveBadgeFromCard}
                        onMoveBadgeAcrossCards={onMoveBadgeAcrossCards}
                        onAddStackCard={onAddStackCard}
                        onToggleStackCardVisibility={
                          onToggleStackCardVisibility
                        }
                        onDeleteStackCard={onDeleteStackCard}
                        onReorderStackCards={onReorderStackCards}
                        onAddCustomBadgeToCard={onAddCustomBadgeToCard}
                      />
                    </div>
                  );
                }

                if (secId === "links") {
                  return (
                    <div
                      key="links"
                      data-readme-section-wrapper="links"
                      data-section-order-index={orderIdx}
                      className={cn(
                        "group/sec relative rounded-[12px] transition-all duration-150",
                        isDraggingThis && "opacity-45",
                        isDropTarget && "ring-2 ring-[var(--ember)]"
                      )}
                    >
                      {!isModalFullscreen &&
                        renderSectionToolbar(
                          "links",
                          orderIdx,
                          visIdx,
                          visibleSectionIds.length,
                          () => onSelectPart("links")
                        )}

                      <CanvasLinksSection
                        creatureConfig={creatureConfig}
                        readmeConfig={readmeConfig}
                        activePart={activePart}
                        align={readmeConfig.align}
                        onSelectLinks={() => onSelectPart("links")}
                        onUpdateLinks={(nextLinks) =>
                          onUpdateReadmeField("actionLinks", nextLinks)
                        }
                        onHideLinks={() =>
                          onUpdateReadmeField("showLinksRow", false)
                        }
                        onShowUndoToast={onShowUndoToast}
                      />
                    </div>
                  );
                }

                if (secId === "creature") {
                  return (
                    <div
                      key="creature"
                      data-readme-section-wrapper="creature"
                      data-section-order-index={orderIdx}
                      className={cn(
                        "group/sec relative rounded-[12px] transition-all duration-150",
                        isDraggingThis && "opacity-45",
                        isDropTarget && "ring-2 ring-[var(--ember)]"
                      )}
                    >
                      {!isModalFullscreen &&
                        renderSectionToolbar(
                          "creature",
                          orderIdx,
                          visIdx,
                          visibleSectionIds.length,
                          () => onSelectPart("creature")
                        )}

                      <div
                        data-canvas-section="creature"
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectPart("creature")}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectPart("creature");
                          }
                        }}
                        className={cn(
                          "relative flex cursor-pointer rounded-[12px] px-2 py-2.5 transition-colors duration-150",
                          readmeConfig.bannerSource === "custom-image" &&
                            customBannerAlign === "left"
                            ? "justify-start"
                            : readmeConfig.bannerSource === "custom-image" &&
                                customBannerAlign === "right"
                              ? "justify-end"
                              : "justify-center",
                          activePart === "creature"
                            ? "bg-[var(--gh-surface)]/55"
                            : "hover:bg-[var(--gh-surface)]/30"
                        )}
                      >
                        {readmeConfig.bannerSource === "custom-image" &&
                        activeCustomBannerAsset ? (
                          <div
                            style={{
                              width: `${customBannerWidthPx}px`,
                              maxWidth: "100%",
                            }}
                          >
                            <img
                              src={activeCustomBannerAsset.previewUrl}
                              alt={
                                readmeConfig.customBannerAlt ||
                                activeCustomBannerAsset.alt
                              }
                              className="block h-auto w-full rounded-[6px]"
                            />
                          </div>
                        ) : readmeConfig.bannerSource === "custom-image" ? (
                          <div className="flex h-36 w-full items-center justify-center rounded-[8px] bg-[var(--gh-surface)] text-[13px] text-[var(--gh-muted)]">
                            Select an image in the Banner inspector to place your WebP banner here.
                          </div>
                        ) : (
                          <div
                            style={{
                              width: `${bannerWidthPx}px`,
                              maxWidth: "100%",
                              ...(creatureConfig.backgroundMode === "custom"
                                ? { backgroundColor: derived.background }
                                : {}),
                            }}
                            className="overflow-hidden rounded-[6px]"
                          >
                            <CreatureAnimatedView
                              config={creatureConfig}
                              className="w-full"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                if (secId === "stats") {
                  return (
                    <div
                      key="stats"
                      data-readme-section-wrapper="stats"
                      data-section-order-index={orderIdx}
                      className={cn(
                        "group/sec relative rounded-[12px] transition-all duration-150",
                        isDraggingThis && "opacity-45",
                        isDropTarget && "ring-2 ring-[var(--ember)]"
                      )}
                    >
                      {!isModalFullscreen &&
                        renderSectionToolbar(
                          "stats",
                          orderIdx,
                          visIdx,
                          visibleSectionIds.length,
                          () => onSelectPart("creature")
                        )}

                      <div
                        onClick={() => onSelectPart("creature")}
                        className="gh-markdown-body cursor-pointer rounded-[10px] px-2 py-1"
                      >
                        <h3>
                          {resolveDynamicTokens(
                            readmeConfig.statsTableTitle ||
                              "Profile activity summary",
                            creatureConfig
                          )}
                        </h3>
                        <table>
                          <thead>
                            <tr>
                              <th>Metric</th>
                              <th>Value</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>Creature</td>
                              <td>
                                {meta.name} ({viewLabel})
                              </td>
                            </tr>
                            <tr>
                              <td>Evolution stage</td>
                              <td>
                                Stage {stage.stage} of 5 ({stage.rank})
                              </td>
                            </tr>
                            <tr>
                              <td>Commits</td>
                              <td>
                                <code>
                                  {creatureConfig.commits.toLocaleString(
                                    "en-US"
                                  )}
                                </code>{" "}
                                commits
                              </td>
                            </tr>
                            <tr>
                              <td>Top languages ({visibleLanguages.length})</td>
                              <td>
                                {visibleLanguages.map((l) => l.name).join(", ")}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                }

                if (secId === "terminal") {
                  return (
                    <div
                      key="terminal"
                      data-readme-section-wrapper="terminal"
                      data-section-order-index={orderIdx}
                      className={cn(
                        "group/sec relative rounded-[12px] transition-all duration-150",
                        isDraggingThis && "opacity-45",
                        isDropTarget && "ring-2 ring-[var(--ember)]"
                      )}
                    >
                      {!isModalFullscreen &&
                        renderSectionToolbar(
                          "terminal",
                          orderIdx,
                          visIdx,
                          visibleSectionIds.length,
                          () => onSelectPart("terminal")
                        )}

                      <CanvasTerminalCardSection
                        creatureConfig={creatureConfig}
                        readmeConfig={readmeConfig}
                        snapshot={snapshot}
                        githubTheme={githubTheme}
                        activePart={activePart}
                        onSelectTerminal={() => onSelectPart("terminal")}
                        onHideTerminal={() =>
                          onToggleSectionVisibility("terminal", false)
                        }
                      />
                    </div>
                  );
                }

                return null;
              })}

              {/* Quiet inline "+ Add section" bar when canvas has content */}
              {!isMarkerOnly &&
                !isBlankCanvas &&
                !isModalFullscreen &&
                hiddenSectionIds.length > 0 && (
                  <div className="flex justify-center pt-1">
                    <Popover
                      open={addSectionOpen}
                      onOpenChange={setAddSectionOpen}
                    >
                      <PopoverTrigger
                        render={
                          <button
                            type="button"
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-[var(--gh-border)] bg-[var(--gh-surface)]/70 px-3.5 text-[12px] font-medium text-[var(--gh-muted)] transition-colors hover:border-[var(--gh-link)] hover:text-[var(--gh-text)]"
                          />
                        }
                      >
                        <Plus className="size-3.5" />
                        <span>Add section</span>
                      </PopoverTrigger>
                      <PopoverContent
                        data-app="studio"
                        className="w-60 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-2 text-[var(--text)] ring-0 shadow-[var(--shadow-float)]"
                      >
                        <div className="mb-1 px-2 py-1 text-[11px] font-semibold text-[var(--text-3)] uppercase">
                          Add to README
                        </div>
                        <div className="flex flex-col gap-1">
                          {hiddenSectionIds.map((secId) => (
                            <button
                              key={secId}
                              type="button"
                              onClick={() => {
                                onAddSection(secId);
                                onSelectPart(
                                  secId === "intro"
                                    ? "header"
                                    : secId === "stats"
                                      ? "creature"
                                      : secId
                                );
                                setAddSectionOpen(false);
                              }}
                              className="flex w-full cursor-pointer items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
                            >
                              <span>{SECTION_LABELS[secId]}</span>
                              <Plus className="size-3.5 text-[var(--text-2)]" />
                            </button>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                )}
            </div>
          </div>
        </div>
      </div>
    );

    if (!isModalFullscreen && widthMode === "github-848") {
      return (
        <ScaledReadmeViewport
          intrinsicWidth={intrinsicWidth}
          zoomMode={zoomMode}
          onFitZoomChange={setFitZoom}
        >
          {innerContent}
        </ScaledReadmeViewport>
      );
    }

    return innerContent;
  };

  return (
    <TooltipProvider delay={160}>
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
        {/* Scrollable Canvas Viewport — ZERO editor toolbar on top! */}
        <div
          ref={canvasScrollRef}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(DIRTYREADME_BLOCK_MIME)) {
              e.preventDefault();
              if (!paletteDragOver) setPaletteDragOver(true);
            }
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setPaletteDragOver(false);
            }
          }}
          onDrop={handlePaletteDrop}
          className={cn(
            "relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 transition-colors duration-150 sm:p-5",
            paletteDragOver && "bg-[var(--ember-soft)]/35"
          )}
        >
          {paletteDragOver && (
            <div className="pointer-events-none sticky top-2 z-30 mx-auto rounded-full border border-[var(--ember)] bg-[var(--surface)] px-4 py-1.5 text-[12px] font-semibold text-[var(--ember)] shadow-[var(--shadow-float)]">
              Drop anywhere on canvas to insert block
            </div>
          )}

          {viewMode === "visual" && !fullscreen && (
            <>
              {readmeConfig.rawOverride !== null ? (
                <div className="flex flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface-2)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[var(--warning)]">
                      Raw markdown override is active. Changing any visual control returns to generated mode.
                    </span>
                    <StudioButton
                      variant="secondary"
                      size="sm"
                      onClick={() => onChangeRawMarkdown(null)}
                    >
                      <RefreshCw />
                      <span>Return to visual canvas</span>
                    </StudioButton>
                  </div>
                  <pre className="studio-mono max-h-[540px] overflow-auto rounded-[12px] bg-[var(--surface)] p-4 text-[13px] leading-relaxed text-[var(--text)]">
                    {resolveDynamicTokens(
                      readmeConfig.rawOverride,
                      creatureConfig
                    )}
                  </pre>
                </div>
              ) : (
                readmeBoxContent(false)
              )}

              {/* Quiet unobtrusive status footer at bottom of canvas scroll */}
              <div className="mx-auto mt-1 flex w-full max-w-[880px] flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--surface-2)]/70 px-4 py-2 text-[11px] text-[var(--text-2)]">
                <div className="studio-mono flex flex-wrap items-center gap-4 tabular-nums">
                  <span>{words} words</span>
                  <span>{chars} chars</span>
                  <span>{linesCount} lines</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {onGithubThemeChange && (
                    <div
                      role="group"
                      aria-label="README canvas theme"
                      className="inline-flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-0.5"
                    >
                      <button
                        type="button"
                        aria-pressed={githubTheme === "light"}
                        onClick={() => onGithubThemeChange("light")}
                        className={cn(
                          "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors",
                          githubTheme === "light"
                            ? "bg-[var(--primary)] text-[var(--on-primary)]"
                            : "text-[var(--text-2)] hover:text-[var(--text)]"
                        )}
                      >
                        <Sun className="size-3" />
                        <span>Light</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={githubTheme === "dark"}
                        onClick={() => onGithubThemeChange("dark")}
                        className={cn(
                          "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors",
                          githubTheme === "dark"
                            ? "bg-[var(--primary)] text-[var(--on-primary)]"
                            : "text-[var(--text-2)] hover:text-[var(--text)]"
                        )}
                      >
                        <Moon className="size-3" />
                        <span>Dark</span>
                      </button>
                    </div>
                  )}
                  <span className="hidden sm:inline">
                    Type <kbd className="studio-mono rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px]">/</kbd> for blocks or drag section handles to reorder
                  </span>
                </div>
              </div>
            </>
          )}

          {viewMode === "markdown" && (
            <div className="mx-auto flex w-full max-w-[880px] flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/70 px-4 py-2.5">
                <span className="studio-mono text-[13px] font-medium text-[var(--text)]">
                  {username}/README.md
                </span>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="canvas-raw-override-switch"
                      size="sm"
                      checked={editRawMode || readmeConfig.rawOverride !== null}
                      onCheckedChange={(c) => {
                        const enable = Boolean(c);
                        setEditRawMode(enable);
                        if (enable && readmeConfig.rawOverride === null) {
                          onChangeRawMarkdown(readmeMarkdown);
                        }
                      }}
                    />
                    <label
                      htmlFor="canvas-raw-override-switch"
                      className="cursor-pointer text-[13px] font-medium text-[var(--text)]"
                    >
                      Edit raw source
                    </label>
                  </div>

                  {readmeConfig.rawOverride !== null && (
                    <StudioButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditRawMode(false);
                        onChangeRawMarkdown(null);
                      }}
                    >
                      <RefreshCw />
                      <span>Reset to generated</span>
                    </StudioButton>
                  )}

                  <StudioButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopy("md-view", readmeMarkdown)}
                  >
                    {copiedId === "md-view" ? <Check /> : <Copy />}
                    <span>
                      {copiedId === "md-view" ? "Copied" : "Copy markdown"}
                    </span>
                  </StudioButton>
                </div>
              </div>

              {editRawMode || readmeConfig.rawOverride !== null ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--text-2)]">
                    <span>
                      Dynamic tokens still resolve automatically during publish.
                    </span>
                    <div className="flex items-center gap-2">
                      <Switch
                        id="raw-wrap-toggle"
                        size="sm"
                        checked={rawWrapLines}
                        onCheckedChange={(c) => setRawWrapLines(Boolean(c))}
                      />
                      <label htmlFor="raw-wrap-toggle" className="cursor-pointer">
                        Wrap lines
                      </label>
                    </div>
                  </div>
                  <textarea
                    aria-label="Full raw README.md source"
                    rows={20}
                    value={readmeConfig.rawOverride ?? readmeMarkdown}
                    onChange={(e) => onChangeRawMarkdown(e.target.value)}
                    spellCheck={false}
                    wrap={rawWrapLines ? "soft" : "off"}
                    className="studio-mono w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] p-4 text-[13px] leading-6 text-[var(--text)] focus:border-[var(--text-3)] focus:bg-[var(--surface)] focus:outline-none"
                  />
                </div>
              ) : (
                <pre className="studio-mono max-h-[640px] overflow-auto rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/70 p-4 text-[13px] leading-relaxed text-[var(--text)]">
                  {debouncedMarkdown}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Slash Command Menu Overlay */}
        {slashState && viewMode === "visual" && (
          <div
            role="listbox"
            aria-label="Insert block menu"
            style={{ top: slashState.top, left: slashState.left }}
            className="fixed z-50 w-72 overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-float)]"
          >
            <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-3)] uppercase">
              Insert block
            </div>
            <div className="max-h-64 overflow-y-auto">
              {filteredSlashItems.length === 0 ? (
                <div className="px-2.5 py-3 text-[12px] text-[var(--text-2)]">
                  No matching blocks.
                </div>
              ) : (
                filteredSlashItems.map((item, idx) => {
                  const active = idx === slashIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        executeSlashCommandRef.current(item);
                      }}
                      onMouseEnter={() => setSlashIndex(idx)}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left transition-colors duration-150",
                        active
                          ? "bg-[var(--surface-3)] text-[var(--text)]"
                          : "text-[var(--text-2)] hover:text-[var(--text)]"
                      )}
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--surface-2)] text-[var(--text)]">
                        {item.icon}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[13px] font-medium text-[var(--text)]">
                          {item.label}
                        </span>
                        <span className="truncate text-[11px] text-[var(--text-2)]">
                          {item.description}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Portal floating ghost while dragging section */}
        {sectionDrag &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={sectionGhostRef}
              style={{
                left: 0,
                top: 0,
                transform: `translate3d(${sectionDrag.x + 14}px, ${sectionDrag.y + 14}px, 0)`,
              }}
              className="pointer-events-none fixed z-[100] flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--text)] shadow-[var(--shadow-float)] will-change-transform"
            >
              <GripVertical className="size-3.5 text-[var(--ember)]" />
              <span>{SECTION_LABELS[sectionDrag.sectionId]}</span>
            </div>,
            document.body
          )}

        {/* Templates Gallery Modal */}
        <TemplateGalleryDialog
          open={templatesOpen}
          onOpenChange={setTemplatesOpen}
          creatureConfig={creatureConfig}
          githubTheme={githubTheme}
          currentMarkdown={readmeConfig.advancedProfileMarkdown}
          onApplyTemplate={handleApplyTemplate}
        />

        {/* Shared Image Studio Dialog for Editor Insertion */}
        <ImageStudioDialog
          open={editorImageOpen}
          onOpenChange={setEditorImageOpen}
          mode="editor"
          username={username}
          githubTheme={githubTheme}
          onConfirmAsset={(asset) => {
            onRegisterCustomImage(asset);
            onUpdateReadmeField("showIntroSection", true);
            onViewModeChange("visual");
            editor
              ?.chain()
              .focus()
              .setImage({
                src: asset.previewUrl,
                alt: asset.alt,
                repoPath: `./${asset.repoPath}`,
              } as Parameters<
                ReturnType<NonNullable<typeof editor>["chain"]>["setImage"]
              >[0])
              .run();
          }}
          onInsertExternalUrl={(url, alt) => {
            onUpdateReadmeField("showIntroSection", true);
            onViewModeChange("visual");
            editor?.chain().focus().setImage({ src: url, alt }).run();
          }}
        />

        {/* Fullscreen Modal Canvas */}
        <StudioDialog
          open={fullscreen}
          onOpenChange={onFullscreenChange}
          title="Full profile README canvas"
          description="Edit your 848px GitHub profile README with full vertical room."
          maxWidthClass="sm:max-w-[1000px]"
          footer={
            <StudioButton
              variant="primary"
              pill
              onClick={() => onFullscreenChange(false)}
            >
              Done editing
            </StudioButton>
          }
        >
          <div className="overflow-x-auto">
            {fullscreen && readmeBoxContent(true)}
          </div>
        </StudioDialog>
      </div>
    </TooltipProvider>
  );
});
