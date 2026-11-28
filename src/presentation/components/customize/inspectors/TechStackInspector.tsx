"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { cn } from "cn";
import {
  TECH_CATEGORIES_ORDER,
  TECH_CATEGORY_LABELS,
  type ReadmeBadge,
  type ReadmeConfig,
  type TechCategory,
} from "@/domain/profile/entities";
import { buildShieldBadgeUrl } from "@/domain/profile/readmeService";
import { Switch } from "@/components/ui/switch";
import { StudioAccordionCard } from "../../../studio/ui/StudioAccordionCard";
import { StudioButton } from "../../../studio/ui/StudioButton";
import { StudioColorSwatch } from "../../../studio/ui/StudioColorSwatch";
import { StudioField, StudioInput } from "../../../studio/ui/StudioInput";

interface TechStackInspectorProps {
  readmeConfig: ReadmeConfig;
  selectedCardId: string;
  onSelectCardId: (cardId: string) => void;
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
}

type CategoryFilter = "all" | TechCategory;

interface DragPayload {
  badgeId: string;
  fromCardId: string | null;
}

export function TechStackInspector({
  readmeConfig,
  selectedCardId,
  onSelectCardId,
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
}: TechStackInspectorProps) {
  const customSeqRef = useRef(1);
  const [badgeCategory, setBadgeCategory] = useState<CategoryFilter>("all");
  const [badgeSearch, setBadgeSearch] = useState("");
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dropCardId, setDropCardId] = useState<string | null>(null);

  const [newBadgeLabel, setNewBadgeLabel] = useState("");
  const [newBadgeLogo, setNewBadgeLogo] = useState("");
  const [newBadgeColor, setNewBadgeColor] = useState("#0D9488");
  const [newBadgeError, setNewBadgeError] = useState<string | null>(null);

  const activeCardIdx = Math.max(
    0,
    readmeConfig.stackCards.findIndex((c) => c.id === selectedCardId)
  );
  const activeCard = readmeConfig.stackCards[activeCardIdx] ?? null;
  const activeCardId = activeCard?.id ?? "";

  const badgeById = useMemo(
    () => new Map(readmeConfig.badges.map((b) => [b.id, b])),
    [readmeConfig.badges]
  );

  const activeCardBadgeSet = useMemo(
    () => new Set(activeCard?.badgeIds ?? []),
    [activeCard]
  );

  const filteredBadges = useMemo(() => {
    const query = badgeSearch.trim().toLowerCase();
    return readmeConfig.badges.filter((b) => {
      const matchesCat =
        badgeCategory === "all" || b.category === badgeCategory;
      const matchesQuery =
        !query ||
        b.label.toLowerCase().includes(query) ||
        (b.category &&
          TECH_CATEGORY_LABELS[b.category].toLowerCase().includes(query));
      return matchesCat && matchesQuery;
    });
  }, [readmeConfig.badges, badgeCategory, badgeSearch]);

  const readPayloadFromEvent = (e: React.DragEvent): DragPayload | null => {
    const raw = e.dataTransfer?.getData("application/json");
    if (raw) {
      try {
        return JSON.parse(raw) as DragPayload;
      } catch {
        // Fallback to React state payload
      }
    }
    return dragPayload;
  };

  const handleDropOnCard = (e: React.DragEvent, targetCardId: string) => {
    e.preventDefault();
    const payload = readPayloadFromEvent(e);
    if (!payload) return;
    if (payload.fromCardId) {
      onMoveBadgeAcrossCards(payload.badgeId, payload.fromCardId, targetCardId);
    } else {
      onAddBadgeToCard(targetCardId, payload.badgeId);
    }
    onSelectCardId(targetCardId);
    setDragPayload(null);
    setDropCardId(null);
  };

  const handleDropOnChip = (
    e: React.DragEvent,
    targetCardId: string,
    targetBadgeId: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const payload = readPayloadFromEvent(e);
    if (!payload) return;
    if (payload.fromCardId) {
      onMoveBadgeAcrossCards(
        payload.badgeId,
        payload.fromCardId,
        targetCardId,
        targetBadgeId
      );
    } else {
      onAddBadgeToCard(targetCardId, payload.badgeId, targetBadgeId);
    }
    onSelectCardId(targetCardId);
    setDragPayload(null);
    setDropCardId(null);
  };

  const handleAddCustomBadge = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newBadgeLabel.trim();
    if (!label) {
      setNewBadgeError("Enter a badge name such as Zig or WebGPU.");
      return;
    }
    if (!activeCardId) {
      setNewBadgeError("Create a group first.");
      return;
    }
    const logoSlug = newBadgeLogo.trim().toLowerCase().replace(/\s+/g, "");
    if (logoSlug && !/^[a-z0-9-]+$/.test(logoSlug)) {
      setNewBadgeError(
        "Icon slug may use lowercase letters, numbers and hyphens only."
      );
      return;
    }
    const seq = customSeqRef.current++;
    onAddCustomBadgeToCard(activeCardId, {
      id: `custom-${seq}-${Date.now()}`,
      label,
      color: newBadgeColor.replace("#", ""),
      ...(logoSlug ? { logo: logoSlug, logoColor: "white" } : {}),
      category: "skills",
    });
    setNewBadgeLabel("");
    setNewBadgeLogo("");
    setNewBadgeError(null);
  };

  const customBadgePreview: ReadmeBadge = {
    id: "preview",
    label: newBadgeLabel.trim() || "Custom",
    color: newBadgeColor.replace("#", "") || "0D9488",
    logo: newBadgeLogo.trim().toLowerCase().replace(/\s+/g, "") || undefined,
    logoColor: "white",
    enabled: true,
  };

  const activeResolvedBadges = activeCard
    ? activeCard.badgeIds
        .map((id) => badgeById.get(id))
        .filter((b): b is ReadmeBadge => Boolean(b))
    : [];

  return (
    <div className="flex flex-col gap-4">
      {/* Group toolbar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <StudioButton
          variant="secondary"
          size="sm"
          onClick={() => {
            const id = onAddStackCard(
              `Stack group ${readmeConfig.stackCards.length + 1}`
            );
            onSelectCardId(id);
          }}
        >
          <Plus />
          <span>New group</span>
        </StudioButton>

        {readmeConfig.stackCards.length > 1 && (
          <StudioButton
            variant="ghost"
            size="sm"
            onClick={onCombineStackCards}
          >
            <LayoutGrid />
            <span>Combine</span>
          </StudioButton>
        )}

        {readmeConfig.savedOrganizedCards !== null && (
          <StudioButton
            variant="secondary"
            size="sm"
            onClick={onUndoCombineStackCards}
          >
            <Undo2 />
            <span>Restore ({readmeConfig.savedOrganizedCards.length})</span>
          </StudioButton>
        )}
      </div>

      {/* Group selector pills */}
      {readmeConfig.stackCards.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[16px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-2)]/60 p-5 text-center">
          <p className="text-[13px] text-[var(--text-2)]">
            No tech stack groups yet.
          </p>
          <StudioButton
            variant="primary"
            size="sm"
            onClick={() => {
              const newId = onAddStackCard("Tech stack");
              onSelectCardId(newId);
            }}
          >
            <Plus />
            <span>Create first group</span>
          </StudioButton>
        </div>
      ) : (
        <>
          <div className="studio-no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {readmeConfig.stackCards.map((card, idx) => {
              const selected = card.id === activeCardId;
              const isDropping = dropCardId === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onSelectCardId(card.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropCardId(card.id);
                  }}
                  onDragLeave={() => {
                    if (dropCardId === card.id) setDropCardId(null);
                  }}
                  onDrop={(e) => handleDropOnCard(e, card.id)}
                  className={cn(
                    "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors",
                    selected
                      ? "border-transparent bg-[var(--primary)] text-[var(--on-primary)]"
                      : isDropping
                        ? "border-[var(--ember)] bg-[var(--ember-soft)] text-[var(--text)]"
                        : "border-[var(--line)] bg-[var(--surface-2)] text-[var(--text-2)] hover:text-[var(--text)]",
                    card.visible === false && "opacity-55"
                  )}
                >
                  <span className="max-w-[110px] truncate">
                    {card.title.trim() || `Group ${idx + 1}`}
                  </span>
                  <span className="studio-mono text-[11px] opacity-75">
                    {card.badgeIds.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Group Card */}
          {activeCard && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDropCardId(activeCard.id);
              }}
              onDragLeave={() => {
                if (dropCardId === activeCard.id) setDropCardId(null);
              }}
              onDrop={(e) => handleDropOnCard(e, activeCard.id)}
              className={cn(
                "flex flex-col gap-3 rounded-[16px] border p-3.5 transition-colors",
                dropCardId === activeCard.id
                  ? "border-[var(--ember)] bg-[var(--ember-soft)]"
                  : "border-[var(--line)] bg-[var(--surface-2)]/70"
              )}
            >
              <StudioField
                label="Group heading"
                htmlFor={`stack-card-title-${activeCard.id}`}
                trailing={
                  <span className="studio-mono text-[11px] text-[var(--text-2)] tabular-nums">
                    {activeResolvedBadges.length} badges
                  </span>
                }
              >
                <StudioInput
                  id={`stack-card-title-${activeCard.id}`}
                  value={activeCard.title}
                  onChange={(e) =>
                    onRenameStackCard(activeCard.id, e.target.value)
                  }
                  placeholder="Languages & Frontend"
                  className="bg-[var(--surface)]"
                />
              </StudioField>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Switch
                    id={`stack-visible-${activeCard.id}`}
                    size="sm"
                    checked={activeCard.visible !== false}
                    onCheckedChange={(checked) =>
                      onToggleStackCardVisibility(
                        activeCard.id,
                        Boolean(checked)
                      )
                    }
                  />
                  <label
                    htmlFor={`stack-visible-${activeCard.id}`}
                    className="cursor-pointer text-[12px] font-medium text-[var(--text)]"
                  >
                    Show in README
                  </label>
                </div>

                <div className="flex items-center gap-1">
                  <StudioButton
                    variant="ghost"
                    size="icon"
                    disabled={activeCardIdx === 0}
                    onClick={() =>
                      onReorderStackCards(activeCardIdx, activeCardIdx - 1)
                    }
                    aria-label="Move card up"
                    title="Move up"
                    className="size-7"
                  >
                    <ArrowUp className="size-3.5" />
                  </StudioButton>
                  <StudioButton
                    variant="ghost"
                    size="icon"
                    disabled={
                      activeCardIdx === readmeConfig.stackCards.length - 1
                    }
                    onClick={() =>
                      onReorderStackCards(activeCardIdx, activeCardIdx + 1)
                    }
                    aria-label="Move card down"
                    title="Move down"
                    className="size-7"
                  >
                    <ArrowDown className="size-3.5" />
                  </StudioButton>
                  <StudioButton
                    variant="ghost"
                    size="icon"
                    onClick={() => onDeleteStackCard(activeCard.id)}
                    aria-label="Delete card"
                    title="Delete group"
                    className="size-7 hover:text-[var(--danger)]"
                  >
                    <Trash2 className="size-3.5" />
                  </StudioButton>
                </div>
              </div>

              {activeResolvedBadges.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-[var(--line)] bg-[var(--surface)] py-3 text-center text-[12px] text-[var(--text-2)]">
                  Click skills below to add badges to this group.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeResolvedBadges.map((badge, idx) => (
                    <div
                      key={`${activeCard.id}-${badge.id}`}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        const payload: DragPayload = {
                          badgeId: badge.id,
                          fromCardId: activeCard.id,
                        };
                        setDragPayload(payload);
                        e.dataTransfer.setData(
                          "application/json",
                          JSON.stringify(payload)
                        );
                      }}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setDropCardId(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) =>
                        handleDropOnChip(e, activeCard.id, badge.id)
                      }
                      className="inline-flex min-h-[28px] cursor-grab items-center gap-1 rounded-[9px] border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text)] active:cursor-grabbing"
                    >
                      <GripVertical className="size-3 shrink-0 text-[var(--text-3)]" />
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: `#${badge.color}` }}
                      />
                      <span className="max-w-[96px] truncate">
                        {badge.label}
                      </span>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onMoveBadgeAcrossCards(
                            badge.id,
                            activeCard.id,
                            activeCard.id,
                            activeResolvedBadges[idx - 1]?.id
                          )
                        }
                        aria-label={`Move ${badge.label} left`}
                        className="flex size-4 cursor-pointer items-center justify-center rounded text-[var(--text-3)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] disabled:opacity-30"
                      >
                        <ChevronLeft className="size-3" />
                      </button>

                      <button
                        type="button"
                        disabled={idx === activeResolvedBadges.length - 1}
                        onClick={() => {
                          const nextItem = activeResolvedBadges[idx + 1];
                          if (nextItem) {
                            onMoveBadgeAcrossCards(
                              nextItem.id,
                              activeCard.id,
                              activeCard.id,
                              badge.id
                            );
                          }
                        }}
                        aria-label={`Move ${badge.label} right`}
                        className="flex size-4 cursor-pointer items-center justify-center rounded text-[var(--text-3)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] disabled:opacity-30"
                      >
                        <ChevronRight className="size-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onRemoveBadgeFromCard(activeCard.id, badge.id)
                        }
                        aria-label={`Remove ${badge.label}`}
                        className="flex size-4 cursor-pointer items-center justify-center rounded text-[var(--text-3)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Skills Library */}
          <div className="flex flex-col gap-2.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface-2)]/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--text)]">
                Skills library
              </span>
              <span className="studio-mono text-[11px] text-[var(--text-2)] tabular-nums">
                {readmeConfig.badges.length} skills
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--text-3)]" />
              <StudioInput
                aria-label="Search skills"
                value={badgeSearch}
                onChange={(e) => setBadgeSearch(e.target.value)}
                placeholder="Search skills..."
                className="h-8 bg-[var(--surface)] pl-8 text-[12px] sm:h-8"
              />
            </div>

            <div className="studio-no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setBadgeCategory("all")}
                className={cn(
                  "shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium",
                  badgeCategory === "all"
                    ? "bg-[var(--primary)] text-[var(--on-primary)]"
                    : "bg-[var(--surface)] text-[var(--text-2)] hover:text-[var(--text)]"
                )}
              >
                All
              </button>
              {TECH_CATEGORIES_ORDER.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setBadgeCategory(cat)}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
                    badgeCategory === cat
                      ? "bg-[var(--primary)] text-[var(--on-primary)]"
                      : "bg-[var(--surface)] text-[var(--text-2)] hover:text-[var(--text)]"
                  )}
                >
                  {TECH_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="flex max-h-52 flex-wrap content-start gap-1.5 overflow-y-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5">
              {filteredBadges.length === 0 ? (
                <p className="w-full py-4 text-center text-[12px] text-[var(--text-2)]">
                  No skills matched.
                </p>
              ) : (
                filteredBadges.map((badge) => {
                  const inActiveCard = activeCardBadgeSet.has(badge.id);
                  return (
                    <button
                      key={badge.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        const payload: DragPayload = {
                          badgeId: badge.id,
                          fromCardId: null,
                        };
                        setDragPayload(payload);
                        e.dataTransfer.setData(
                          "application/json",
                          JSON.stringify(payload)
                        );
                      }}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setDropCardId(null);
                      }}
                      onClick={() => {
                        if (!activeCardId) return;
                        if (inActiveCard) {
                          onRemoveBadgeFromCard(activeCardId, badge.id);
                        } else {
                          onAddBadgeToCard(activeCardId, badge.id);
                        }
                      }}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 rounded-[8px] border px-2 py-1 text-[11px] font-medium transition-colors",
                        inActiveCard
                          ? "border-[var(--tide)]/40 bg-[var(--tide-soft)] text-[var(--text)]"
                          : "border-[var(--line)] bg-[var(--surface-2)]/75 text-[var(--text-2)] hover:text-[var(--text)]"
                      )}
                    >
                      {inActiveCard ? (
                        <Check className="size-3 shrink-0 text-[var(--tide)]" />
                      ) : (
                        <Plus className="size-3 shrink-0" />
                      )}
                      <span className="truncate">{badge.label}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Custom Badge Accordion */}
          <StudioAccordionCard
            title="Create custom badge"
            subtitle="Any label, simple-icons slug, and hex color"
            icon={<Sparkles />}
            defaultOpen={false}
          >
            <form onSubmit={handleAddCustomBadge} className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[var(--text-2)]">
                  Preview
                </span>
                <img
                  src={buildShieldBadgeUrl(customBadgePreview)}
                  alt={customBadgePreview.label}
                  className="h-5 w-auto"
                />
              </div>

              <StudioField
                label="Name"
                htmlFor="custom-badge-name"
                error={newBadgeError}
              >
                <StudioInput
                  id="custom-badge-name"
                  value={newBadgeLabel}
                  invalid={Boolean(newBadgeError)}
                  onChange={(e) => {
                    setNewBadgeLabel(e.target.value);
                    if (newBadgeError) setNewBadgeError(null);
                  }}
                  placeholder="Zig"
                  className="bg-[var(--surface)]"
                />
              </StudioField>

              <StudioField
                label="Icon slug"
                htmlFor="custom-badge-slug"
                helper="Optional simple-icons slug."
              >
                <StudioInput
                  id="custom-badge-slug"
                  monospace
                  value={newBadgeLogo}
                  onChange={(e) => setNewBadgeLogo(e.target.value)}
                  placeholder="zig"
                  className="bg-[var(--surface)]"
                />
              </StudioField>

              <div className="flex items-center justify-between gap-2 pt-1">
                <StudioColorSwatch
                  label="Badge color"
                  value={newBadgeColor}
                  onChange={setNewBadgeColor}
                  hideInput
                />
                <StudioButton type="submit" variant="primary" size="sm">
                  Add badge
                </StudioButton>
              </div>
            </form>
          </StudioAccordionCard>
        </>
      )}
    </div>
  );
}
