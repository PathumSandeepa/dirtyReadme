"use client";

import { useMemo, useState } from "react";
import {
  CheckSquare,
  FileCode2,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Layers,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Search,
  SeparatorHorizontal,
  Smile,
  Sparkles,
  Table2,
  Wand2,
  X,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { StudioInput } from "../../studio/ui/StudioInput";

const PROFILE_EMOJIS = [
  "👋",
  "🚀",
  "💻",
  "⚡",
  "🧠",
  "🌱",
  "🔥",
  "🛠️",
  "✨",
  "🎯",
  "📫",
  "🌍",
  "📚",
  "🎨",
  "🤝",
  "☕",
  "🧪",
  "📦",
  "🛡️",
  "⭐",
  "🏆",
  "💡",
  "📌",
  "🔍",
];

export type InsertBlockAction =
  | "h1"
  | "h2"
  | "h3"
  | "paragraph"
  | "quote"
  | "bulletList"
  | "orderedList"
  | "taskList"
  | "image"
  | "table"
  | "divider"
  | "link"
  | "codeBlock"
  | "stackGroup"
  | "linkButtons"
  | "creatureBanner";

export type CanvasDropPayload =
  | { kind: "block"; action: InsertBlockAction }
  | { kind: "snippet"; snippetId: "status" | "roadmap" | "visitors" }
  | { kind: "token"; token: string };

export const DIRTYREADME_BLOCK_MIME = "application/x-dirtyreadme-block";

interface InsertPaletteProps {
  onInsertBlock: (action: InsertBlockAction) => void;
  onInsertEmoji: (emoji: string) => void;
  onInsertSnippet: (snippetId: "status" | "roadmap" | "visitors") => void;
}

interface PaletteItemDef {
  id: string;
  label: string;
  keywords: string;
  group: "Text" | "Lists" | "Media" | "Code" | "Profile";
  icon: React.ComponentType<{ className?: string }>;
  payload: CanvasDropPayload;
  onActivate: () => void;
}

function DraggablePaletteTile({
  icon: Icon,
  label,
  payload,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  payload: CanvasDropPayload;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DIRTYREADME_BLOCK_MIME, JSON.stringify(payload));
        e.dataTransfer.effectAllowed = "copy";
      }}
      onClick={onClick}
      className="group flex cursor-pointer items-center justify-between gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)]/75 px-2.5 py-2 text-left text-[12px] font-medium text-[var(--text)] transition-[background-color,border-color,transform] duration-150 hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] active:scale-[0.98]"
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="size-3.5 shrink-0 text-[var(--text-2)]" />
        <span className="truncate">{label}</span>
      </span>
      <GripVertical className="size-3 shrink-0 text-[var(--text-3)] opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  );
}

export function InsertPalette({
  onInsertBlock,
  onInsertEmoji,
  onInsertSnippet,
}: InsertPaletteProps) {
  const [emojisOpen, setEmojisOpen] = useState(false);
  const [search, setSearch] = useState("");

  const items = useMemo<PaletteItemDef[]>(
    () => [
      {
        id: "h1",
        label: "Heading 1",
        keywords: "h1 title large heading",
        group: "Text",
        icon: Heading1,
        payload: { kind: "block", action: "h1" },
        onActivate: () => onInsertBlock("h1"),
      },
      {
        id: "h2",
        label: "Heading 2",
        keywords: "h2 subtitle divider heading",
        group: "Text",
        icon: Heading2,
        payload: { kind: "block", action: "h2" },
        onActivate: () => onInsertBlock("h2"),
      },
      {
        id: "h3",
        label: "Heading 3",
        keywords: "h3 heading section",
        group: "Text",
        icon: Heading3,
        payload: { kind: "block", action: "h3" },
        onActivate: () => onInsertBlock("h3"),
      },
      {
        id: "paragraph",
        label: "Paragraph",
        keywords: "text paragraph body",
        group: "Text",
        icon: Pilcrow,
        payload: { kind: "block", action: "paragraph" },
        onActivate: () => onInsertBlock("paragraph"),
      },
      {
        id: "quote",
        label: "Quote",
        keywords: "blockquote callout quote",
        group: "Text",
        icon: Quote,
        payload: { kind: "block", action: "quote" },
        onActivate: () => onInsertBlock("quote"),
      },
      {
        id: "bulletList",
        label: "Bullet list",
        keywords: "list bullets unordered",
        group: "Lists",
        icon: List,
        payload: { kind: "block", action: "bulletList" },
        onActivate: () => onInsertBlock("bulletList"),
      },
      {
        id: "orderedList",
        label: "Numbered list",
        keywords: "ordered numbers steps list",
        group: "Lists",
        icon: ListOrdered,
        payload: { kind: "block", action: "orderedList" },
        onActivate: () => onInsertBlock("orderedList"),
      },
      {
        id: "taskList",
        label: "Checklist",
        keywords: "task checkbox todo roadmap",
        group: "Lists",
        icon: CheckSquare,
        payload: { kind: "block", action: "taskList" },
        onActivate: () => onInsertBlock("taskList"),
      },
      {
        id: "image",
        label: "Image",
        keywords: "image photo webp crop banner",
        group: "Media",
        icon: ImageIcon,
        payload: { kind: "block", action: "image" },
        onActivate: () => onInsertBlock("image"),
      },
      {
        id: "table",
        label: "Table",
        keywords: "table grid rows columns",
        group: "Media",
        icon: Table2,
        payload: { kind: "block", action: "table" },
        onActivate: () => onInsertBlock("table"),
      },
      {
        id: "divider",
        label: "Divider",
        keywords: "hr separator line divider",
        group: "Media",
        icon: SeparatorHorizontal,
        payload: { kind: "block", action: "divider" },
        onActivate: () => onInsertBlock("divider"),
      },
      {
        id: "link",
        label: "Link",
        keywords: "url hyperlink anchor",
        group: "Media",
        icon: Link2,
        payload: { kind: "block", action: "link" },
        onActivate: () => onInsertBlock("link"),
      },
      {
        id: "codeBlock",
        label: "Code block",
        keywords: "code snippet fenced pre",
        group: "Code",
        icon: FileCode2,
        payload: { kind: "block", action: "codeBlock" },
        onActivate: () => onInsertBlock("codeBlock"),
      },
      {
        id: "visitors",
        label: "Visitor counter",
        keywords: "views counter badge profile",
        group: "Code",
        icon: Wand2,
        payload: { kind: "snippet", snippetId: "visitors" },
        onActivate: () => onInsertSnippet("visitors"),
      },
      {
        id: "stackGroup",
        label: "Tech stack group",
        keywords: "tech stack skills badges",
        group: "Profile",
        icon: Layers,
        payload: { kind: "block", action: "stackGroup" },
        onActivate: () => onInsertBlock("stackGroup"),
      },
      {
        id: "linkButtons",
        label: "Link buttons",
        keywords: "social links cta buttons",
        group: "Profile",
        icon: Link2,
        payload: { kind: "block", action: "linkButtons" },
        onActivate: () => onInsertBlock("linkButtons"),
      },
      {
        id: "creatureBanner",
        label: "Creature banner",
        keywords: "creature animated webp banner",
        group: "Profile",
        icon: Sparkles,
        payload: { kind: "block", action: "creatureBanner" },
        onActivate: () => onInsertBlock("creatureBanner"),
      },
    ],
    [onInsertBlock, onInsertSnippet]
  );

  const query = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!query) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(query) ||
        item.keywords.includes(query) ||
        item.group.toLowerCase().includes(query)
    );
  }, [items, query]);

  const groups: PaletteItemDef["group"][] = [
    "Text",
    "Lists",
    "Media",
    "Code",
    "Profile",
  ];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Search blocks */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--text-3)]" />
        <StudioInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search blocks or drag to canvas..."
          aria-label="Search blocks"
          className="h-8 pl-8 pr-8 text-[12px]"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear block search"
            className="absolute top-1/2 right-2 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-3)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[12px] bg-[var(--surface-2)] px-3 py-5 text-center text-[12px] text-[var(--text-2)]">
          No blocks match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        groups.map((group) => {
          const groupItems = filtered.filter((item) => item.group === group);
          if (groupItems.length === 0 && !(group === "Media" && !query)) {
            return null;
          }
          return (
            <div key={group} className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold tracking-[0.02em] text-[var(--text-3)] uppercase">
                {group}
              </span>
              <div
                className={
                  group === "Profile"
                    ? "grid grid-cols-1 gap-1.5"
                    : "grid grid-cols-2 gap-1.5"
                }
              >
                {groupItems.map((item) => (
                  <DraggablePaletteTile
                    key={item.id}
                    icon={item.icon}
                    label={item.label}
                    payload={item.payload}
                    onClick={item.onActivate}
                  />
                ))}

                {group === "Media" && (!query || "emoji".includes(query)) && (
                  <Popover open={emojisOpen} onOpenChange={setEmojisOpen}>
                    <PopoverTrigger
                      render={
                        <button
                          type="button"
                          className="flex cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)]/75 px-2.5 py-2 text-left text-[12px] font-medium text-[var(--text)] transition-colors duration-150 hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]"
                        />
                      }
                    >
                      <Smile className="size-3.5 shrink-0 text-[var(--text-2)]" />
                      <span className="truncate">Emoji</span>
                    </PopoverTrigger>
                    <PopoverContent
                      data-app="studio"
                      className="w-64 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[var(--text)] ring-0 shadow-[var(--shadow-float)]"
                    >
                      <div className="mb-2 text-[12px] font-semibold text-[var(--text)]">
                        Insert emoji
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {PROFILE_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              onInsertEmoji(emoji);
                              setEmojisOpen(false);
                            }}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-[8px] text-base transition-colors hover:bg-[var(--surface-2)]"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
