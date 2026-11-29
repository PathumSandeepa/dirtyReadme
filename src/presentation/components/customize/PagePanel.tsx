"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Moon,
  Sun,
} from "lucide-react";
import type { ReadmeConfig } from "@/domain/profile/entities";
import { StudioField, StudioInput } from "../../studio/ui/StudioInput";
import { StudioSegmentedControl } from "../../studio/ui/StudioSegmentedControl";
import { StudioSliderField } from "../../studio/ui/StudioSliderField";
import { StudioSwitchRow } from "../../studio/ui/StudioSwitchRow";
import type { CustomizePartId } from "./customizeTypes";

interface PagePanelProps {
  activePart?: CustomizePartId;
  readmeConfig: ReadmeConfig;
  githubTheme: "light" | "dark";
  onGithubThemeChange: (theme: "light" | "dark") => void;
  onUpdateReadmeField: <K extends keyof ReadmeConfig>(
    key: K,
    value: ReadmeConfig[K]
  ) => void;
}

export function PagePanel({
  activePart,
  readmeConfig,
  githubTheme,
  onGithubThemeChange,
  onUpdateReadmeField,
}: PagePanelProps) {
  return (
    <div className="flex flex-col gap-5">
      {/* README canvas light / dark theme */}
      <div className="flex flex-col gap-2 rounded-[16px] border border-[var(--line)] bg-[var(--surface-2)]/70 p-3.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[var(--text)]">
            README canvas surface
          </span>
          <span className="text-[12px] leading-4 text-[var(--text-2)]">
            Switch the README preview between GitHub Light and GitHub Dark.
          </span>
        </div>
        <StudioSegmentedControl<"light" | "dark">
          ariaLabel="README canvas theme"
          size="sm"
          value={githubTheme}
          onChange={onGithubThemeChange}
          options={[
            { value: "light", label: "Light", icon: <Sun /> },
            { value: "dark", label: "Dark", icon: <Moon /> },
          ]}
        />
      </div>

      {/* Badges and links alignment (hidden when editing Terminal Card) */}
      {activePart !== "terminal" && (
        <div className="flex flex-col gap-2 rounded-[16px] border border-[var(--line)] bg-[var(--surface-2)]/70 p-3.5">
          <span className="text-[13px] font-semibold text-[var(--text)]">
            Badges and links alignment
          </span>
          <StudioSegmentedControl<"left" | "center" | "right">
            ariaLabel="Badges and links alignment"
            size="sm"
            value={readmeConfig.align}
            onChange={(val) => onUpdateReadmeField("align", val)}
            options={[
              { value: "left", label: "Left", icon: <AlignLeft /> },
              { value: "center", label: "Center", icon: <AlignCenter /> },
              { value: "right", label: "Right", icon: <AlignRight /> },
            ]}
          />
        </div>
      )}

      {/* Creature banner width (shown only when a creature or custom banner is visible) */}
      {readmeConfig.showCreatureBanner !== false && (
        <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface-2)]/70 p-3.5">
          <StudioSliderField
            label="Creature banner width"
            value={readmeConfig.imageWidth}
            min={320}
            max={920}
            step={20}
            unit="px"
            onChange={(next) => onUpdateReadmeField("imageWidth", next)}
            presetSlot={
              <StudioSegmentedControl<string>
                ariaLabel="Creature banner width presets"
                size="sm"
                value={
                  [480, 640, 760, 920].includes(readmeConfig.imageWidth)
                    ? String(readmeConfig.imageWidth)
                    : "custom"
                }
                onChange={(val) => {
                  const n = Number(val);
                  if (Number.isFinite(n)) {
                    onUpdateReadmeField("imageWidth", n);
                  }
                }}
                options={[
                  { value: "480", label: "480" },
                  { value: "640", label: "640" },
                  { value: "760", label: "760" },
                  { value: "920", label: "920" },
                ]}
              />
            }
          />
        </div>
      )}

      {/* Optional sections */}
      <div className="flex flex-col gap-2.5">
        <span className="text-[13px] font-medium text-[var(--text)]">
          Optional sections
        </span>

        {readmeConfig.bannerSource === "creature" && (
          <StudioSwitchRow
            id="page-opt-markers"
            checked={readmeConfig.includeMarkers}
            onCheckedChange={(checked) =>
              onUpdateReadmeField("includeMarkers", checked)
            }
            label="Auto update markers"
            description="Needed for scheduled daily updates in your README."
          />
        )}

        <StudioSwitchRow
          id="page-opt-stats"
          checked={readmeConfig.includeStatsTable}
          onCheckedChange={(checked) =>
            onUpdateReadmeField("includeStatsTable", checked)
          }
          label="Telemetry table"
          description="Adds a stats table with stage, commits and top languages."
        />

        {readmeConfig.includeStatsTable && (
          <StudioField
            label="Telemetry table title"
            htmlFor="page-telemetry-title"
          >
            <StudioInput
              id="page-telemetry-title"
              value={readmeConfig.statsTableTitle}
              onChange={(e) =>
                onUpdateReadmeField("statsTableTitle", e.target.value)
              }
            />
          </StudioField>
        )}
      </div>
    </div>
  );
}
