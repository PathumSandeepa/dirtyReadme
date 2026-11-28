"use client";

import type { CreatureConfig } from "@/domain/creature/entities";
import { DYNAMIC_TOKENS } from "@/domain/profile/entities";
import { resolveDynamicTokens } from "@/domain/profile/readmeService";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DIRTYREADME_BLOCK_MIME } from "./InsertPalette";

interface DynamicValuesListProps {
  creatureConfig: CreatureConfig;
  onInsertToken: (token: string) => void;
}

export function DynamicValuesList({
  creatureConfig,
  onInsertToken,
}: DynamicValuesListProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {DYNAMIC_TOKENS.map((item) => {
        const label = item.token.replaceAll("{{", "").replaceAll("}}", "");
        const resolved = resolveDynamicTokens(item.token, creatureConfig);
        return (
          <Tooltip key={item.token}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      DIRTYREADME_BLOCK_MIME,
                      JSON.stringify({ kind: "token", token: item.token })
                    );
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => onInsertToken(item.token)}
                  className="studio-mono cursor-pointer rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--tide)] transition-colors duration-150 hover:border-[var(--tide)]/40 hover:bg-[var(--tide-soft)]"
                />
              }
            >
              {label}
            </TooltipTrigger>
            <TooltipContent
              data-app="studio"
              className="border-0 bg-[var(--text)] text-[var(--bg)] shadow-[var(--shadow-float)]"
            >
              {resolved}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
