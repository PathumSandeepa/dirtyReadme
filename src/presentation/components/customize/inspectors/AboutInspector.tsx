"use client";

import { CheckSquare, List, Sparkles } from "lucide-react";
import {
  extractHeaderFromMarkdown,
  replaceAboutBodyInMarkdown,
} from "@/domain/profile/headerSync";
import { StudioButton } from "../../../studio/ui/StudioButton";
import { StudioField, StudioTextarea } from "../../../studio/ui/StudioInput";

interface AboutInspectorProps {
  markdown: string;
  onChangeMarkdown: (next: string) => void;
  onInsertSnippet: (snippetMarkdown: string) => void;
}

const ABOUT_SNIPPETS = [
  {
    id: "status",
    label: "Developer status bullets",
    icon: List,
    markdown: [
      "- 🔭 Currently building open source developer tools",
      "- 🌱 Exploring distributed systems & clean UI",
      "- 💬 Ask me about TypeScript, React, and architecture",
    ].join("\n"),
  },
  {
    id: "roadmap",
    label: "Goals checklist",
    icon: CheckSquare,
    markdown: [
      "- [x] Shipped v1.0 open source release",
      "- [ ] Writing more technical deep dives",
    ].join("\n"),
  },
] as const;

export function AboutInspector({
  markdown,
  onChangeMarkdown,
  onInsertSnippet,
}: AboutInspectorProps) {
  const parsed = extractHeaderFromMarkdown(markdown);

  return (
    <div className="flex flex-col gap-5">
      <StudioField
        label="About body (Markdown)"
        htmlFor="inspector-about-markdown"
        helper="Edits the intro paragraphs below your Header. Or click directly inside the canvas to format visually."
      >
        <StudioTextarea
          id="inspector-about-markdown"
          rows={7}
          monospace
          value={parsed.bodyMarkdown}
          onChange={(e) =>
            onChangeMarkdown(
              replaceAboutBodyInMarkdown(markdown, e.target.value)
            )
          }
          placeholder="Write a short intro about what you build, learn, or collaborate on."
          className="text-[12px] leading-relaxed"
        />
      </StudioField>

      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-2)]">
          <Sparkles className="size-3.5 text-[var(--ember)]" />
          <span>Quick snippets</span>
        </span>
        <div className="flex flex-col gap-1.5">
          {ABOUT_SNIPPETS.map((snippet) => {
            const Icon = snippet.icon;
            return (
              <StudioButton
                key={snippet.id}
                variant="secondary"
                size="sm"
                onClick={() => onInsertSnippet(snippet.markdown)}
                className="justify-start"
              >
                <Icon className="size-3.5 text-[var(--text-2)]" />
                <span>{snippet.label}</span>
              </StudioButton>
            );
          })}
        </div>
      </div>
    </div>
  );
}
