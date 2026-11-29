"use client";

import { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Edit3, EyeOff, Plus, X } from "lucide-react";
import { cn } from "cn";
import type { CreatureConfig } from "@/domain/creature/entities";
import {
  CTA_QUICK_TEMPLATES,
  type ReadmeActionLink,
  type ReadmeConfig,
} from "@/domain/profile/entities";
import {
  buildActionLinkBadgeUrl,
  reorderItems,
  resolveDynamicTokens,
} from "@/domain/profile/readmeService";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface CanvasLinksSectionProps {
  creatureConfig: CreatureConfig;
  readmeConfig: ReadmeConfig;
  activePart: string;
  align: "left" | "center" | "right";
  onSelectLinks: () => void;
  onUpdateLinks: (nextLinks: ReadmeActionLink[]) => void;
  onHideLinks: () => void;
  onShowUndoToast: (message: string) => void;
}

interface LinkDragState {
  linkId: string;
  label: string;
  src: string;
  fromIndex: number;
  x: number;
  y: number;
  targetIndex: number;
}

export const CanvasLinksSection = memo(function CanvasLinksSection({
  creatureConfig,
  readmeConfig,
  activePart,
  align,
  onSelectLinks,
  onUpdateLinks,
  onHideLinks,
  onShowUndoToast,
}: CanvasLinksSectionProps) {
  const enabledLinks = readmeConfig.actionLinks.filter(
    (l) => l.enabled && l.label.trim()
  );

  const [dragState, setDragState] = useState<LinkDragState | null>(null);
  const dragStateRef = useRef<LinkDragState | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const dragPendingRef = useRef<{
    linkId: string;
    label: string;
    src: string;
    fromIndex: number;
    startX: number;
    startY: number;
  } | null>(null);
  const [kbPickedId, setKbPickedId] = useState<{
    id: string;
    originalIndex: number;
  } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const reorderEnabledLinks = (fromIdx: number, toIdx: number) => {
    const reorderedEnabled = reorderItems(enabledLinks, fromIdx, toIdx);
    const disabledLinks = readmeConfig.actionLinks.filter(
      (l) => !l.enabled || !l.label.trim()
    );
    onUpdateLinks([...reorderedEnabled, ...disabledLinks]);
  };

  const removeLink = (linkId: string) => {
    onUpdateLinks(
      readmeConfig.actionLinks.filter((l) => l.id !== linkId)
    );
    onShowUndoToast("Link removed");
  };

  const latestCallbacksRef = useRef({
    reorderEnabledLinks,
    enabledLinksLength: enabledLinks.length,
  });
  useEffect(() => {
    latestCallbacksRef.current = {
      reorderEnabledLinks,
      enabledLinksLength: enabledLinks.length,
    };
  });

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const pending = dragPendingRef.current;
      const currentDrag = dragStateRef.current;
      if (pending && !currentDrag) {
        if (
          Math.hypot(
            event.clientX - pending.startX,
            event.clientY - pending.startY
          ) < 4
        ) {
          return;
        }
        const initial: LinkDragState = {
          linkId: pending.linkId,
          label: pending.label,
          src: pending.src,
          fromIndex: pending.fromIndex,
          x: event.clientX,
          y: event.clientY,
          targetIndex: pending.fromIndex,
        };
        dragStateRef.current = initial;
        setDragState(initial);
        return;
      }

      if (!currentDrag) return;
      const clientX = event.clientX;
      const clientY = event.clientY;
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate3d(${clientX + 12}px, ${clientY + 12}px, 0)`;
      }

      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const active = dragStateRef.current;
        if (!active) return;

        const nodes = containerRef.current?.querySelectorAll<HTMLElement>(
          "[data-link-drop='true']"
        );
        if (!nodes || nodes.length === 0) return;

        let bestIdx = active.targetIndex;
        let bestDist = Infinity;
        let isAfter = false;

        nodes.forEach((node) => {
          const idx = Number(node.dataset.linkIndex);
          if (Number.isNaN(idx)) return;
          const rect = node.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dist = Math.hypot(clientX - cx, (clientY - cy) * 1.5);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
            isAfter = clientX > cx;
          }
        });

        const rawSlot = isAfter ? bestIdx + 1 : bestIdx;
        const maxIdx = Math.max(
          0,
          latestCallbacksRef.current.enabledLinksLength - 1
        );
        const nextTarget = Math.max(
          0,
          Math.min(maxIdx, rawSlot > active.fromIndex ? rawSlot - 1 : rawSlot)
        );

        if (nextTarget !== active.targetIndex) {
          const updated = { ...active, targetIndex: nextTarget };
          dragStateRef.current = updated;
          setDragState(updated);
        }
      });
    };

    const handlePointerUp = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      dragPendingRef.current = null;
      const currentDrag = dragStateRef.current;
      if (!currentDrag) return;
      dragStateRef.current = null;
      setDragState(null);
      if (currentDrag.targetIndex !== currentDrag.fromIndex) {
        latestCallbacksRef.current.reorderEnabledLinks(
          currentDrag.fromIndex,
          currentDrag.targetIndex
        );
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  if (enabledLinks.length === 0) return null;

  return (
    <div
      ref={containerRef}
      data-canvas-section="links"
      onClick={onSelectLinks}
      className={cn(
        "group relative flex cursor-pointer flex-wrap items-center gap-2 rounded-[12px] px-3 py-2.5 transition-colors duration-150",
        align === "left"
          ? "justify-start"
          : align === "right"
            ? "justify-end"
            : "justify-center",
        activePart === "links"
          ? "bg-[var(--gh-surface)]/55"
          : "hover:bg-[var(--gh-surface)]/30"
      )}
    >
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Inline quick controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-none absolute -top-3 right-2 z-10 flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 text-[var(--text)] opacity-0 shadow-[var(--shadow-float)] transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
      >
        <button
          type="button"
          onClick={onSelectLinks}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          <Edit3 className="size-3" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={onHideLinks}
          aria-label="Hide links row"
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
        >
          <EyeOff className="size-3" />
          <span>Hide</span>
        </button>
      </div>

      {enabledLinks.map((link, idx) => {
        const src = buildActionLinkBadgeUrl(link, creatureConfig);
        const href = resolveDynamicTokens(link.url, creatureConfig);
        const isBeingDragged = dragState?.linkId === link.id;
        const isDropBefore =
          dragState &&
          dragState.linkId !== link.id &&
          dragState.targetIndex === idx;
        const isKbPicked = kbPickedId?.id === link.id;

        return (
          <div
            key={link.id}
            data-link-drop="true"
            data-link-index={idx}
            className="group/link relative inline-flex items-center"
          >
            {isDropBefore && (
              <span
                aria-hidden="true"
                className="mr-1 h-7 w-[2.5px] rounded-full bg-[var(--ember)]"
              />
            )}

            <a
              href={href}
              draggable={false}
              aria-label={`${link.label} link`}
              style={{ touchAction: "none" }}
              onPointerDown={(e) => {
                if (
                  (e.target as HTMLElement).closest("[data-remove-link]")
                ) {
                  return;
                }
                e.preventDefault();
                dragPendingRef.current = {
                  linkId: link.id,
                  label: link.label,
                  src,
                  fromIndex: idx,
                  startX: e.clientX,
                  startY: e.clientY,
                };
              }}
              onClick={(e) => {
                e.preventDefault();
                onSelectLinks();
              }}
              onKeyDown={(e) => {
                if (e.key === "Delete" || e.key === "Backspace") {
                  e.preventDefault();
                  e.stopPropagation();
                  removeLink(link.id);
                  return;
                }
                if (e.altKey && e.key === "ArrowLeft" && idx > 0) {
                  e.preventDefault();
                  e.stopPropagation();
                  reorderEnabledLinks(idx, idx - 1);
                  setLiveAnnouncement(
                    `Moved ${link.label} to position ${idx} of ${enabledLinks.length}`
                  );
                  return;
                }
                if (
                  e.altKey &&
                  e.key === "ArrowRight" &&
                  idx < enabledLinks.length - 1
                ) {
                  e.preventDefault();
                  e.stopPropagation();
                  reorderEnabledLinks(idx, idx + 1);
                  setLiveAnnouncement(
                    `Moved ${link.label} to position ${idx + 2} of ${enabledLinks.length}`
                  );
                  return;
                }
                if (e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  if (isKbPicked) {
                    setKbPickedId(null);
                    setLiveAnnouncement(`Dropped ${link.label}`);
                  } else {
                    setKbPickedId({ id: link.id, originalIndex: idx });
                    setLiveAnnouncement(
                      `Picked up ${link.label}. Use Left and Right arrows to move, Space to drop, Escape to cancel.`
                    );
                  }
                  return;
                }
                if (isKbPicked) {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    reorderEnabledLinks(idx, kbPickedId.originalIndex);
                    setKbPickedId(null);
                    setLiveAnnouncement("Cancelled move");
                  } else if (e.key === "ArrowLeft" && idx > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    reorderEnabledLinks(idx, idx - 1);
                    setLiveAnnouncement(
                      `Moved ${link.label} to position ${idx} of ${enabledLinks.length}`
                    );
                  } else if (
                    e.key === "ArrowRight" &&
                    idx < enabledLinks.length - 1
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    reorderEnabledLinks(idx, idx + 1);
                    setLiveAnnouncement(
                      `Moved ${link.label} to position ${idx + 2} of ${enabledLinks.length}`
                    );
                  }
                }
              }}
              className={cn(
                "relative inline-flex cursor-grab items-center rounded-[4px] transition-transform duration-150 select-none active:cursor-grabbing",
                isBeingDragged && "scale-95 opacity-30",
                isKbPicked && "ring-2 ring-[var(--ember)]"
              )}
            >
              <img
                src={src}
                alt={link.label}
                draggable={false}
                className="pointer-events-none h-7 w-auto transition-opacity duration-150 hover:opacity-85"
              />
            </a>

            <button
              type="button"
              data-remove-link="true"
              title="Remove"
              aria-label={`Remove ${link.label}`}
              onClick={(e) => {
                e.stopPropagation();
                removeLink(link.id);
              }}
              className="absolute -top-2 -right-2 flex size-5 cursor-pointer items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] opacity-0 shadow-[var(--shadow-float)] transition-opacity duration-150 group-hover/link:opacity-100 group-focus-within/link:opacity-100 hover:text-[var(--danger)]"
            >
              <X className="size-3" />
            </button>
          </div>
        );
      })}

      {/* Add link popover */}
      <Popover open={addOpen} onOpenChange={setAddOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              aria-label="Add link"
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--gh-border)] bg-[var(--gh-surface)] px-2 text-[11px] font-medium text-[var(--gh-muted)] transition-colors hover:text-[var(--gh-text)]"
            />
          }
        >
          <Plus className="size-3.5" />
          <span>Add link</span>
        </PopoverTrigger>
        <PopoverContent
          data-app="studio"
          onClick={(e) => e.stopPropagation()}
          className="w-72 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 text-[var(--text)] ring-0 shadow-[var(--shadow-float)]"
        >
          <div className="mb-2 text-[12px] font-semibold text-[var(--text)]">
            Add platform link
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CTA_QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  onUpdateLinks([
                    ...readmeConfig.actionLinks,
                    {
                      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      label: tpl.label,
                      valueText: tpl.valueText,
                      url: tpl.url,
                      color: tpl.color,
                      logo: tpl.logo,
                      enabled: true,
                    },
                  ]);
                  setAddOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-[8px] bg-[var(--surface-2)] px-2.5 py-1.5 text-left text-[12px] font-medium text-[var(--text)] hover:bg-[var(--surface-3)]"
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: `#${tpl.color}` }}
                />
                <span className="truncate">{tpl.label}</span>
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {/* Portal-rendered floating ghost (immune to ancestor CSS zoom) */}
      {dragState &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={ghostRef}
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${dragState.x + 12}px, ${dragState.y + 12}px, 0)`,
            }}
            className="pointer-events-none fixed z-[100] scale-105 opacity-95 drop-shadow-lg will-change-transform"
          >
            <img src={dragState.src} alt={dragState.label} className="h-7 w-auto" />
          </div>,
          document.body
        )}
    </div>
  );
});
