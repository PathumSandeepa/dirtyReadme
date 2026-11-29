"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { Edit3, EyeOff } from "lucide-react";
import { cn } from "cn";
import type { CreatureConfig } from "@/domain/creature/entities";
import type { ReadmeConfig } from "@/domain/profile/entities";
import {
  buildTerminalCardSvg,
  resolveTerminalCardConfig,
} from "@/domain/profile/terminalCardSvg";
import { renderTerminalCardMediaDataUri } from "@/infrastructure/browser/terminalMediaEngine";
import type { GitHubProfileSnapshot } from "@/infrastructure/github/githubClient";

interface CanvasTerminalCardSectionProps {
  creatureConfig: CreatureConfig;
  readmeConfig: ReadmeConfig;
  snapshot: GitHubProfileSnapshot | null;
  githubTheme: "light" | "dark";
  activePart: string;
  onSelectTerminal: () => void;
  onHideTerminal: () => void;
}

/** Renders the live Neofetch/Terminal SVG profile card directly inside the README canvas. */
export const CanvasTerminalCardSection = memo(function CanvasTerminalCardSection({
  creatureConfig,
  readmeConfig,
  snapshot,
  githubTheme,
  activePart,
  onSelectTerminal,
  onHideTerminal,
}: CanvasTerminalCardSectionProps) {
  const terminalConfig = useMemo(
    () => resolveTerminalCardConfig(readmeConfig.terminalCard),
    [readmeConfig.terminalCard]
  );

  const [mediaState, setMediaState] = useState<{
    key: string;
    uri: string | null;
  }>({ key: "", uri: null });

  const mediaKey = useMemo(
    () =>
      JSON.stringify({
        theme: githubTheme,
        mediaSource: terminalConfig.mediaSource,
        imageStyle: terminalConfig.imageStyle,
        asciiColorMode: terminalConfig.asciiColorMode,
        imageDataUrl: terminalConfig.imageDataUrl,
        imageWidth: terminalConfig.imageWidth,
        creatureRotation: terminalConfig.creatureRotation,
        creatureFlipX: terminalConfig.creatureFlipX,
        creatureFlipY: terminalConfig.creatureFlipY,
        fontSize: terminalConfig.fontSize,
        lineHeight: terminalConfig.lineHeight,
        rows: terminalConfig.rows,
        darkBg: terminalConfig.darkColors.bg,
        darkVal: terminalConfig.darkColors.value,
        lightBg: terminalConfig.lightColors.bg,
        lightVal: terminalConfig.lightColors.value,
        creature: creatureConfig.creature,
        view: creatureConfig.view,
        animationSpeed: creatureConfig.animationSpeed,
        colors: creatureConfig.colors,
        colorMode: creatureConfig.colorMode,
        langKey: creatureConfig.languages.map((l) => l.name).join(","),
      }),
    [creatureConfig, githubTheme, terminalConfig]
  );

  useEffect(() => {
    let cancelled = false;
    renderTerminalCardMediaDataUri(
      terminalConfig,
      creatureConfig,
      githubTheme,
      snapshot
    )
      .then((uri) => {
        if (!cancelled) {
          setMediaState({ key: mediaKey, uri });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMediaState({ key: mediaKey, uri: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [creatureConfig, githubTheme, mediaKey, snapshot, terminalConfig]);

  const activeMediaUri = mediaState.key === mediaKey ? mediaState.uri : null;

  const svgMarkup = useMemo(
    () =>
      buildTerminalCardSvg(
        terminalConfig,
        creatureConfig,
        snapshot,
        githubTheme,
        activeMediaUri
      ),
    [activeMediaUri, creatureConfig, githubTheme, snapshot, terminalConfig]
  );

  return (
    <div
      data-canvas-section="terminal"
      onClick={onSelectTerminal}
      className={cn(
        "group relative cursor-pointer rounded-[12px] p-2 transition-colors duration-150",
        activePart === "terminal"
          ? "bg-[var(--gh-surface)]/55 ring-1 ring-[var(--gh-link)]/35"
          : "hover:bg-[var(--gh-surface)]/30"
      )}
    >
      {/* Inline quick hover pill */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-none absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 text-[var(--text)] opacity-0 shadow-[var(--shadow-float)] transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      >
        <button
          type="button"
          onClick={onSelectTerminal}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          <Edit3 className="size-3" />
          <span>Edit card</span>
        </button>
        <button
          type="button"
          onClick={onHideTerminal}
          aria-label="Hide terminal card"
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
        >
          <EyeOff className="size-3" />
          <span>Hide</span>
        </button>
      </div>

      <div
        aria-label="Terminal profile card preview"
        className="mx-auto w-full max-w-[731px] overflow-hidden [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
    </div>
  );
});
