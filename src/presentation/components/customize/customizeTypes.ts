import type { ReadmeSectionId } from "@/domain/profile/entities";

export type CustomizePartId =
  | "header"
  | "about"
  | "stack"
  | "links"
  | "creature"
  | "terminal";

export interface CustomizePartMeta {
  id: CustomizePartId;
  group: "text-stack" | "creature";
  label: string;
  description: string;
  nextLabel: string;
}

export const CUSTOMIZE_PARTS: CustomizePartMeta[] = [
  {
    id: "header",
    group: "text-stack",
    label: "Header",
    description: "Edit your profile heading, role tagline and text alignment.",
    nextLabel: "Next: About",
  },
  {
    id: "about",
    group: "text-stack",
    label: "About",
    description: "Write your intro, insert quick snippets and add media blocks.",
    nextLabel: "Next: Tech stack",
  },
  {
    id: "stack",
    group: "text-stack",
    label: "Tech stack",
    description: "Organize badges into groups and pick from 202 skills.",
    nextLabel: "Next: Links",
  },
  {
    id: "links",
    group: "text-stack",
    label: "Links",
    description: "Add social, writing and portfolio link badges.",
    nextLabel: "Next: Creature",
  },
  {
    id: "creature",
    group: "creature",
    label: "Banner & Creature",
    description: "Customize your animated creature or upload a custom banner image.",
    nextLabel: "Next: Terminal card",
  },
  {
    id: "terminal",
    group: "creature",
    label: "Terminal card",
    description:
      "Neofetch-style dark/light SVG profile card with ASCII photo or creature.",
    nextLabel: "Continue to publish",
  },
];

export function isCustomizePartId(value: string): value is CustomizePartId {
  return (
    value === "header" ||
    value === "about" ||
    value === "stack" ||
    value === "links" ||
    value === "creature" ||
    value === "terminal"
  );
}

export function sectionIdToPartId(sectionId: ReadmeSectionId): CustomizePartId {
  switch (sectionId) {
    case "intro":
      return "header";
    case "stack":
      return "stack";
    case "links":
      return "links";
    case "creature":
    case "stats":
      return "creature";
    case "terminal":
      return "terminal";
  }
}

export function partIdToSectionId(partId: CustomizePartId): ReadmeSectionId {
  switch (partId) {
    case "header":
    case "about":
      return "intro";
    case "stack":
      return "stack";
    case "links":
      return "links";
    case "creature":
      return "creature";
    case "terminal":
      return "terminal";
  }
}
