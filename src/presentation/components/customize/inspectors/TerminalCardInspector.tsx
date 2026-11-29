"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Crop,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  LayoutPanelLeft,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import { cn } from "cn";
import type { CreatureConfig, CreatureId } from "@/domain/creature/entities";
import {
  DEFAULT_TERMINAL_CARD_CONFIG,
  TERMINAL_CARD_COLOR_PRESETS,
  TERMINAL_CARD_FONT_OPTIONS,
  type TerminalCardConfig,
  type TerminalCardRow,
  type TerminalCardThemeColors,
} from "@/domain/profile/entities";
import {
  buildTerminalCardSvg,
  computeTerminalCardLayout,
  resolveTerminalCardConfig,
} from "@/domain/profile/terminalCardSvg";
import { downloadTextFile } from "@/infrastructure/browser/downloadAdapter";
import {
  fileToOptimizedDataUrl,
  renderTerminalCardMediaDataUri,
} from "@/infrastructure/browser/terminalMediaEngine";
import type { GitHubProfileSnapshot } from "@/infrastructure/github/githubClient";
import { StudioAccordionCard } from "../../../studio/ui/StudioAccordionCard";
import { StudioButton } from "../../../studio/ui/StudioButton";
import { StudioColorSwatch } from "../../../studio/ui/StudioColorSwatch";
import { StudioField, StudioInput } from "../../../studio/ui/StudioInput";
import { StudioSegmentedControl } from "../../../studio/ui/StudioSegmentedControl";
import { StudioSliderField } from "../../../studio/ui/StudioSliderField";
import { TerminalImageCropDialog } from "../TerminalImageCropDialog";

interface TerminalCardInspectorProps {
  creatureConfig: CreatureConfig;
  terminalCard?: TerminalCardConfig;
  snapshot: GitHubProfileSnapshot | null;
  githubTheme: "light" | "dark";
  onGithubThemeChange: (theme: "light" | "dark") => void;
  onSelectCreature: (creature: CreatureId) => void;
  onUpdateTerminalCard: (
    updater: (prev: TerminalCardConfig) => TerminalCardConfig,
    coalesceKey?: string
  ) => void;
  onUseAsFullReadme: () => void;
}

export function TerminalCardInspector({
  creatureConfig,
  terminalCard,
  snapshot,
  githubTheme,
  onGithubThemeChange,
  onSelectCreature,
  onUpdateTerminalCard,
  onUseAsFullReadme,
}: TerminalCardInspectorProps) {
  const cfg = resolveTerminalCardConfig(terminalCard);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editColorTheme, setEditColorTheme] = useState<"dark" | "light">(
    githubTheme
  );
  const [cropOpen, setCropOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState<"dark" | "light" | null>(null);

  const layout = useMemo(
    () => computeTerminalCardLayout(cfg, creatureConfig, snapshot),
    [cfg, creatureConfig, snapshot]
  );
  const mediaAspect = layout.imgWidth / Math.max(200, layout.imgHeight);

  const activeColors: TerminalCardThemeColors =
    editColorTheme === "dark" ? cfg.darkColors : cfg.lightColors;

  const updateActiveColors = (
    key: keyof TerminalCardThemeColors,
    hex: string
  ) => {
    const field = editColorTheme === "dark" ? "darkColors" : "lightColors";
    onUpdateTerminalCard(
      (prev) => ({
        ...prev,
        [field]: {
          ...prev[field],
          [key]: hex,
        },
      }),
      `terminal:color:${editColorTheme}:${key}`
    );
  };

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await fileToOptimizedDataUrl(file);
      onUpdateTerminalCard((prev) => ({
        ...prev,
        enabled: true,
        mediaSource: "image",
        imageSourceDataUrl: dataUrl,
        imageDataUrl: dataUrl,
      }));
      setCropOpen(true);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not read selected image."
      );
    }
  };

  const updateRow = (
    rowId: string,
    updater: (row: TerminalCardRow) => TerminalCardRow
  ) => {
    onUpdateTerminalCard(
      (prev) => ({
        ...prev,
        rows: prev.rows.map((r) => (r.id === rowId ? updater(r) : r)),
      }),
      `terminal:row:${rowId}`
    );
  };

  const moveRow = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= cfg.rows.length) return;
    onUpdateTerminalCard((prev) => {
      const next = [...prev.rows];
      const [moved] = next.splice(idx, 1);
      next.splice(nextIdx, 0, moved);
      return { ...prev, rows: next };
    });
  };

  const addRow = (kind: TerminalCardRow["kind"]) => {
    const id = `r-${kind}-${Math.random().toString(36).slice(2, 7)}`;
    const newRow: TerminalCardRow =
      kind === "kv"
        ? { id, kind: "kv", key: "Role", value: "Software Engineer" }
        : kind === "section"
          ? { id, kind: "section", title: "Highlights" }
          : kind === "pair"
            ? {
                id,
                kind: "pair",
                leftKey: "Repos",
                leftValue: "{{REPOS}}",
                rightKey: "Stars",
                rightValue: "{{STARS}}",
              }
            : { id, kind: "spacer" };
    onUpdateTerminalCard((prev) => ({
      ...prev,
      enabled: true,
      rows: [...prev.rows, newRow],
    }));
  };

  const handleSyncGitHubRows = () => {
    const safeUser = creatureConfig.username.trim() || "your-username";
    onUpdateTerminalCard((prev) => ({
      ...prev,
      enabled: true,
      headerText: `${safeUser}@github`,
      rows: prev.rows.map((r) => {
        if (r.kind === "kv" && r.key === "Host") {
          return {
            ...r,
            value: snapshot?.company?.trim() || "Independent",
          };
        }
        if (r.kind === "kv" && r.key === "Region") {
          return {
            ...r,
            value: snapshot?.location?.trim() || "Worldwide",
          };
        }
        if (r.kind === "kv" && r.key === "Website") {
          return {
            ...r,
            value:
              snapshot?.website?.trim().replace(/^https?:\/\//, "") ||
              `github.com/${safeUser}`,
          };
        }
        return r;
      }),
    }));
  };

  const handleDownloadSvg = async (theme: "dark" | "light") => {
    setExportBusy(theme);
    try {
      const mediaUri = await renderTerminalCardMediaDataUri(
        cfg,
        creatureConfig,
        theme,
        snapshot
      );
      const svg = buildTerminalCardSvg(
        cfg,
        creatureConfig,
        snapshot,
        theme,
        mediaUri
      );
      downloadTextFile(`profile-${theme}.svg`, svg, "image/svg+xml");
    } finally {
      setExportBusy(null);
    }
  };

  const cropSource = cfg.imageSourceDataUrl || cfg.imageDataUrl;

  return (
    <div className="flex flex-col gap-3">
      {/* 1. MEDIA & POSITION (Open by default) */}
      <StudioAccordionCard
        title="Media & Position"
        subtitle="Image or creature side, crop & orientation"
        icon={<LayoutPanelLeft className="size-4" />}
        defaultOpen
      >
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--text-2)]">
                Position
              </span>
              <StudioSegmentedControl<"left" | "right">
                ariaLabel="Terminal card media position"
                size="sm"
                value={cfg.mediaSide}
                onChange={(mediaSide) =>
                  onUpdateTerminalCard((prev) => ({ ...prev, mediaSide }))
                }
                options={[
                  { value: "left", label: "Left" },
                  { value: "right", label: "Right" },
                ]}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--text-2)]">
                Source
              </span>
              <StudioSegmentedControl<"image" | "creature">
                ariaLabel="Terminal card media source"
                size="sm"
                value={cfg.mediaSource}
                onChange={(mediaSource) =>
                  onUpdateTerminalCard((prev) => ({
                    ...prev,
                    enabled: true,
                    mediaSource,
                  }))
                }
                options={[
                  { value: "image", label: "Image", icon: <ImageIcon /> },
                  { value: "creature", label: "Creature", icon: <Sparkles /> },
                ]}
              />
            </div>
          </div>

          {cfg.mediaSource === "image" ? (
            <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/60 p-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleImageUpload}
                className="sr-only"
              />

              <div className="flex items-center gap-2">
                {cfg.imageDataUrl && (
                  <div
                    role="img"
                    aria-label="Uploaded media thumbnail"
                    className="h-12 w-9 shrink-0 rounded-[8px] border border-[var(--line)] bg-[var(--surface)]"
                    style={{
                      backgroundImage: `url("${cfg.imageDataUrl}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }}
                  />
                )}
                <StudioButton
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1"
                >
                  <Upload />
                  <span>{cfg.imageDataUrl ? "Change" : "Upload photo"}</span>
                </StudioButton>

                {cropSource && (
                  <StudioButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setCropOpen(true)}
                    aria-label="Select crop area"
                    title="Select crop preview area"
                  >
                    <Crop />
                    <span>Crop</span>
                  </StudioButton>
                )}

                {cfg.imageDataUrl && (
                  <StudioButton
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onUpdateTerminalCard((prev) => ({
                        ...prev,
                        imageDataUrl: null,
                        imageSourceDataUrl: null,
                      }))
                    }
                    aria-label="Remove uploaded image"
                    title="Reset to default ASCII silhouette"
                  >
                    <Trash2 />
                  </StudioButton>
                )}
              </div>

              {uploadError && (
                <p className="text-[12px] text-[var(--danger)]">{uploadError}</p>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--text-2)]">
                  Style
                </span>
                <StudioSegmentedControl<"ascii" | "original">
                  ariaLabel="Terminal card image style"
                  size="sm"
                  value={cfg.imageStyle}
                  onChange={(imageStyle) =>
                    onUpdateTerminalCard((prev) => ({ ...prev, imageStyle }))
                  }
                  options={[
                    { value: "ascii", label: "ASCII art" },
                    { value: "original", label: "Original" },
                  ]}
                />
              </div>

              {cfg.imageStyle === "ascii" && cfg.imageDataUrl && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-[var(--text-2)]">
                    Shading
                  </span>
                  <StudioSegmentedControl<"tinted" | "mono">
                    ariaLabel="ASCII shading mode"
                    size="sm"
                    value={cfg.asciiColorMode}
                    onChange={(asciiColorMode) =>
                      onUpdateTerminalCard((prev) => ({
                        ...prev,
                        asciiColorMode,
                      }))
                    }
                    options={[
                      { value: "tinted", label: "Tinted" },
                      { value: "mono", label: "Monochrome" },
                    ]}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)]/60 p-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--text-2)]">
                  Species
                </span>
                <StudioSegmentedControl<CreatureId>
                  ariaLabel="Terminal card creature species"
                  size="sm"
                  value={creatureConfig.creature}
                  onChange={onSelectCreature}
                  options={[
                    { value: "tulkun", label: "Tulkun" },
                    { value: "jellyfish", label: "Jellyfish" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--text-2)]">
                  Transform
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    aria-label="Rotate left 90 degrees"
                    title="Rotate left (-90°)"
                    onClick={() =>
                      onUpdateTerminalCard((prev) => ({
                        ...prev,
                        creatureRotation: (prev.creatureRotation + 270) % 360,
                      }))
                    }
                    className="flex h-9 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:bg-[var(--surface-3)]"
                  >
                    <RotateCcw className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Rotate right 90 degrees"
                    title="Rotate right (+90°)"
                    onClick={() =>
                      onUpdateTerminalCard((prev) => ({
                        ...prev,
                        creatureRotation: (prev.creatureRotation + 90) % 360,
                      }))
                    }
                    className="flex h-9 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] transition-colors hover:bg-[var(--surface-3)]"
                  >
                    <RotateCw className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Flip left and right"
                    aria-pressed={cfg.creatureFlipX}
                    title="Flip horizontal"
                    onClick={() =>
                      onUpdateTerminalCard((prev) => ({
                        ...prev,
                        creatureFlipX: !prev.creatureFlipX,
                      }))
                    }
                    className={cn(
                      "flex h-9 cursor-pointer items-center justify-center rounded-[10px] border transition-colors",
                      cfg.creatureFlipX
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-3)]"
                    )}
                  >
                    <FlipHorizontal2 className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Flip upside down"
                    aria-pressed={Boolean(cfg.creatureFlipY)}
                    title="Flip vertical"
                    onClick={() =>
                      onUpdateTerminalCard((prev) => ({
                        ...prev,
                        creatureFlipY: !prev.creatureFlipY,
                      }))
                    }
                    className={cn(
                      "flex h-9 cursor-pointer items-center justify-center rounded-[10px] border transition-colors",
                      cfg.creatureFlipY
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-3)]"
                    )}
                  >
                    <FlipVertical2 className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <StudioSliderField
                label="Panel width"
                value={cfg.imageWidth}
                min={180}
                max={340}
                step={5}
                unit="px"
                onChange={(imageWidth) =>
                  onUpdateTerminalCard(
                    (prev) => ({ ...prev, imageWidth }),
                    "terminal:imageWidth"
                  )
                }
              />
            </div>
            <button
              type="button"
              disabled={cfg.imageWidth === DEFAULT_TERMINAL_CARD_CONFIG.imageWidth}
              onClick={() =>
                onUpdateTerminalCard((prev) => ({
                  ...prev,
                  imageWidth: DEFAULT_TERMINAL_CARD_CONFIG.imageWidth,
                }))
              }
              aria-label="Reset panel width to default"
              title="Reset to default box width (269px)"
              className="mt-0.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--text)] disabled:cursor-default disabled:opacity-35"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>
      </StudioAccordionCard>

      {/* 2. FONT & COLORS */}
      <StudioAccordionCard
        title="Font & Colors"
        subtitle="Presets, typography & card colors"
        icon={<Palette className="size-4" />}
        defaultOpen={false}
      >
        <div className="flex flex-col gap-3.5">
          {/* Palette Presets */}
          <div className="grid grid-cols-2 gap-1.5">
            {TERMINAL_CARD_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onUpdateTerminalCard((prev) => ({
                    ...prev,
                    darkColors: { ...preset.dark },
                    lightColors: { ...preset.light },
                  }))
                }
                className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)]/70 px-2.5 py-2 text-left text-[12px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-3)]"
              >
                <span
                  className="size-3 shrink-0 rounded-full border border-white/20"
                  style={{ backgroundColor: preset.dark.bg }}
                />
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: preset.dark.key }}
                />
                <span className="truncate">{preset.label}</span>
              </button>
            ))}
          </div>

          <StudioField label="Font family" htmlFor="terminal-font-select">
            <select
              id="terminal-font-select"
              value={cfg.fontFamily}
              onChange={(e) =>
                onUpdateTerminalCard((prev) => ({
                  ...prev,
                  fontFamily: e.target.value,
                }))
              }
              className="h-9 w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] px-3 text-[13px] text-[var(--text)] outline-none focus:border-[var(--line-strong)]"
            >
              {TERMINAL_CARD_FONT_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </StudioField>

          <StudioSliderField
            label="Font size"
            value={cfg.fontSize}
            min={10}
            max={16}
            step={0.5}
            unit="px"
            onChange={(fontSize) =>
              onUpdateTerminalCard(
                (prev) => ({ ...prev, fontSize }),
                "terminal:fontSize"
              )
            }
          />

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[var(--text-2)]">
              Font weight
            </span>
            <StudioSegmentedControl<string>
              ariaLabel="Terminal font weight"
              size="sm"
              value={String(cfg.fontWeight)}
              onChange={(val) =>
                onUpdateTerminalCard((prev) => ({
                  ...prev,
                  fontWeight: Number(val),
                }))
              }
              options={[
                { value: "400", label: "Regular" },
                { value: "500", label: "Medium" },
                { value: "600", label: "Semi" },
                { value: "700", label: "Bold" },
              ]}
            />
          </div>

          {/* Per-theme Color Pickers */}
          <div className="flex flex-col gap-2.5 border-t border-[var(--line)] pt-3">
            <StudioSegmentedControl<"dark" | "light">
              ariaLabel="Edit colors for card theme"
              size="sm"
              value={editColorTheme}
              onChange={(nextTheme) => {
                setEditColorTheme(nextTheme);
                onGithubThemeChange(nextTheme);
              }}
              options={[
                { value: "dark", label: "Dark SVG" },
                { value: "light", label: "Light SVG" },
              ]}
            />

            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {(
                [
                  ["bg", "Background"],
                  ["header", "Headers"],
                  ["key", "Labels"],
                  ["value", "Values"],
                  ["dots", "Dots"],
                  ["border", "Border"],
                ] as [keyof TerminalCardThemeColors, string][]
              ).map(([field, label]) => (
                <div
                  key={field}
                  className="flex items-center justify-between gap-1.5"
                >
                  <span className="truncate text-[12px] text-[var(--text-2)]">
                    {label}
                  </span>
                  <StudioColorSwatch
                    hideInput
                    label={label}
                    value={activeColors[field]}
                    onChange={(hex) => updateActiveColors(field, hex)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </StudioAccordionCard>

      {/* 3. PROFILE LINES */}
      <StudioAccordionCard
        title="Profile Lines"
        subtitle="Edit fields, sections & stats"
        icon={<Type className="size-4" />}
        defaultOpen={false}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-end gap-2">
            <StudioField
              label="Terminal header"
              htmlFor="terminal-header-input"
              className="flex-1"
            >
              <StudioInput
                id="terminal-header-input"
                value={cfg.headerText}
                onChange={(e) =>
                  onUpdateTerminalCard(
                    (prev) => ({ ...prev, headerText: e.target.value }),
                    "terminal:headerText"
                  )
                }
                placeholder="{{USERNAME}}@github"
              />
            </StudioField>
            <StudioButton
              variant="secondary"
              size="sm"
              onClick={handleSyncGitHubRows}
              title="Fill GitHub handle, host, location & website"
            >
              <RefreshCw />
              <span>Sync</span>
            </StudioButton>
          </div>

          <div className="flex max-h-[320px] flex-col gap-2 overflow-y-auto pr-0.5">
            {cfg.rows.map((row, idx) => (
              <div
                key={row.id}
                className="flex flex-col gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)]/65 p-2.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-[var(--text-2)] uppercase">
                    {row.kind === "kv"
                      ? "Field"
                      : row.kind === "section"
                        ? "Section header"
                        : row.kind === "pair"
                          ? "Dual stat"
                          : "Blank spacer"}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveRow(idx, -1)}
                      aria-label="Move line up"
                      className="flex size-6 cursor-pointer items-center justify-center rounded-[6px] text-[var(--text-2)] hover:bg-[var(--surface-3)] disabled:opacity-30"
                    >
                      <ArrowUp className="size-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cfg.rows.length - 1}
                      onClick={() => moveRow(idx, 1)}
                      aria-label="Move line down"
                      className="flex size-6 cursor-pointer items-center justify-center rounded-[6px] text-[var(--text-2)] hover:bg-[var(--surface-3)] disabled:opacity-30"
                    >
                      <ArrowDown className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTerminalCard((prev) => ({
                          ...prev,
                          rows: prev.rows.filter((r) => r.id !== row.id),
                        }))
                      }
                      aria-label="Delete line"
                      className="flex size-6 cursor-pointer items-center justify-center rounded-[6px] text-[var(--text-2)] hover:bg-[var(--surface-3)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>

                {row.kind === "kv" && (
                  <div className="grid grid-cols-5 gap-1.5">
                    <StudioInput
                      value={row.key}
                      aria-label="Field label"
                      onChange={(e) =>
                        updateRow(row.id, (r) =>
                          r.kind === "kv" ? { ...r, key: e.target.value } : r
                        )
                      }
                      placeholder="Key"
                      className="col-span-2 h-8 text-[12px]"
                    />
                    <StudioInput
                      value={row.value}
                      aria-label="Field value"
                      onChange={(e) =>
                        updateRow(row.id, (r) =>
                          r.kind === "kv" ? { ...r, value: e.target.value } : r
                        )
                      }
                      placeholder="Value"
                      className="col-span-3 h-8 text-[12px]"
                    />
                  </div>
                )}

                {row.kind === "section" && (
                  <StudioInput
                    value={row.title}
                    aria-label="Section title"
                    onChange={(e) =>
                      updateRow(row.id, (r) =>
                        r.kind === "section"
                          ? { ...r, title: e.target.value }
                          : r
                      )
                    }
                    placeholder="Section title"
                    className="h-8 text-[12px]"
                  />
                )}

                {row.kind === "pair" && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <StudioInput
                      value={row.leftKey}
                      aria-label="Left stat key"
                      onChange={(e) =>
                        updateRow(row.id, (r) =>
                          r.kind === "pair"
                            ? { ...r, leftKey: e.target.value }
                            : r
                        )
                      }
                      placeholder="Repos"
                      className="h-8 text-[12px]"
                    />
                    <StudioInput
                      value={row.leftValue}
                      aria-label="Left stat value"
                      onChange={(e) =>
                        updateRow(row.id, (r) =>
                          r.kind === "pair"
                            ? { ...r, leftValue: e.target.value }
                            : r
                        )
                      }
                      placeholder="{{REPOS}}"
                      className="h-8 text-[12px]"
                    />
                    <StudioInput
                      value={row.rightKey}
                      aria-label="Right stat key"
                      onChange={(e) =>
                        updateRow(row.id, (r) =>
                          r.kind === "pair"
                            ? { ...r, rightKey: e.target.value }
                            : r
                        )
                      }
                      placeholder="Stars"
                      className="h-8 text-[12px]"
                    />
                    <StudioInput
                      value={row.rightValue}
                      aria-label="Right stat value"
                      onChange={(e) =>
                        updateRow(row.id, (r) =>
                          r.kind === "pair"
                            ? { ...r, rightValue: e.target.value }
                            : r
                        )
                      }
                      placeholder="{{STARS}}"
                      className="h-8 text-[12px]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <StudioButton
              variant="secondary"
              size="sm"
              onClick={() => addRow("kv")}
            >
              <Plus />
              <span>Add field</span>
            </StudioButton>
            <StudioButton
              variant="secondary"
              size="sm"
              onClick={() => addRow("section")}
            >
              <Plus />
              <span>Add section</span>
            </StudioButton>
            <StudioButton
              variant="secondary"
              size="sm"
              onClick={() => addRow("pair")}
            >
              <Plus />
              <span>Add stat pair</span>
            </StudioButton>
            <StudioButton
              variant="ghost"
              size="sm"
              onClick={() => addRow("spacer")}
            >
              <Plus />
              <span>Blank line</span>
            </StudioButton>
          </div>
        </div>
      </StudioAccordionCard>

      {/* Clean Compact Action Bar */}
      <div className="flex flex-col gap-2 pt-1">
        <StudioButton
          variant="secondary"
          size="sm"
          onClick={onUseAsFullReadme}
          className="w-full justify-center"
        >
          <Sparkles />
          <span>Use terminal card as full README</span>
        </StudioButton>

        <div className="flex items-center gap-1.5">
          <StudioButton
            variant="ghost"
            size="sm"
            disabled={exportBusy !== null}
            onClick={() => void handleDownloadSvg("dark")}
            className="flex-1"
          >
            <Download />
            <span>{exportBusy === "dark" ? "..." : "Dark SVG"}</span>
          </StudioButton>
          <StudioButton
            variant="ghost"
            size="sm"
            disabled={exportBusy !== null}
            onClick={() => void handleDownloadSvg("light")}
            className="flex-1"
          >
            <Download />
            <span>{exportBusy === "light" ? "..." : "Light SVG"}</span>
          </StudioButton>
          <StudioButton
            variant="ghost"
            size="sm"
            aria-label="Reset card defaults"
            title="Reset card defaults"
            onClick={() =>
              onUpdateTerminalCard(() => ({
                ...DEFAULT_TERMINAL_CARD_CONFIG,
                enabled: true,
                darkColors: { ...DEFAULT_TERMINAL_CARD_CONFIG.darkColors },
                lightColors: { ...DEFAULT_TERMINAL_CARD_CONFIG.lightColors },
                rows: DEFAULT_TERMINAL_CARD_CONFIG.rows.map((r) => ({ ...r })),
              }))
            }
          >
            <RotateCcw />
          </StudioButton>
        </div>
      </div>

      <TerminalImageCropDialog
        open={cropOpen}
        onOpenChange={setCropOpen}
        sourceDataUrl={cropSource}
        aspectRatio={mediaAspect}
        onApplyCrop={(croppedDataUrl) =>
          onUpdateTerminalCard((prev) => ({
            ...prev,
            enabled: true,
            mediaSource: "image",
            imageDataUrl: croppedDataUrl,
          }))
        }
      />
    </div>
  );
}
