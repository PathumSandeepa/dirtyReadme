import type { CreatureConfig } from "@/domain/creature/entities";
import {
  DEFAULT_TERMINAL_CARD_CONFIG,
  type TerminalCardConfig,
} from "@/domain/profile/entities";
import { resolveDynamicTokens } from "@/domain/profile/readmeService";
import type { GitHubProfileSnapshot } from "@/infrastructure/github/githubClient";

function escapeXml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Merges partial or older persisted TerminalCardConfig values with safe defaults. */
export function resolveTerminalCardConfig(
  cfg?: Partial<TerminalCardConfig> | null
): TerminalCardConfig {
  const base = DEFAULT_TERMINAL_CARD_CONFIG;
  if (!cfg) {
    return {
      ...base,
      darkColors: { ...base.darkColors },
      lightColors: { ...base.lightColors },
      rows: base.rows.map((r) => ({ ...r })),
    };
  }
  return {
    ...base,
    ...cfg,
    imageWidth: Number.isFinite(cfg.imageWidth)
      ? Math.min(340, Math.max(160, Number(cfg.imageWidth)))
      : base.imageWidth,
    imageRadius: Number.isFinite(cfg.imageRadius)
      ? Math.min(24, Math.max(0, Number(cfg.imageRadius)))
      : base.imageRadius,
    imageSourceDataUrl:
      typeof cfg.imageSourceDataUrl === "string"
        ? cfg.imageSourceDataUrl
        : cfg.imageDataUrl ?? null,
    creatureRotation: Number.isFinite(cfg.creatureRotation)
      ? Number(cfg.creatureRotation)
      : base.creatureRotation,
    creatureFlipX: Boolean(cfg.creatureFlipX),
    creatureFlipY: Boolean(cfg.creatureFlipY),
    fontSize: Number.isFinite(cfg.fontSize)
      ? Math.min(18, Math.max(9.5, Number(cfg.fontSize)))
      : base.fontSize,
    fontWeight: Number.isFinite(cfg.fontWeight)
      ? Number(cfg.fontWeight)
      : base.fontWeight,
    lineHeight: Number.isFinite(cfg.lineHeight)
      ? Math.min(26, Math.max(12, Number(cfg.lineHeight)))
      : base.lineHeight,
    cardRadius: Number.isFinite(cfg.cardRadius)
      ? Math.min(28, Math.max(0, Number(cfg.cardRadius)))
      : base.cardRadius,
    darkColors: { ...base.darkColors, ...(cfg.darkColors ?? {}) },
    lightColors: { ...base.lightColors, ...(cfg.lightColors ?? {}) },
    rows: Array.isArray(cfg.rows)
      ? cfg.rows.map((r) => ({ ...r }))
      : base.rows.map((r) => ({ ...r })),
  };
}

function resolveTerminalText(
  text: string,
  creature: CreatureConfig,
  snapshot: GitHubProfileSnapshot | null
): string {
  const withCore = resolveDynamicTokens(text, creature);
  const repos =
    snapshot && Number.isFinite(snapshot.publicRepos)
      ? snapshot.publicRepos.toLocaleString("en-US")
      : "16";
  const stars =
    snapshot && Number.isFinite(snapshot.totalStars)
      ? snapshot.totalStars.toLocaleString("en-US")
      : "4";
  const followers =
    snapshot && Number.isFinite(snapshot.followers)
      ? snapshot.followers.toLocaleString("en-US")
      : "19";
  const company = snapshot?.company?.trim() || "Independent";
  const location = snapshot?.location?.trim() || "Worldwide";
  const website =
    snapshot?.website?.trim().replace(/^https?:\/\//, "") ||
    `github.com/${creature.username.trim() || "your-username"}`;

  return withCore
    .replaceAll("{{REPOS}}", repos)
    .replaceAll("{{STARS}}", stars)
    .replaceAll("{{FOLLOWERS}}", followers)
    .replaceAll("{{COMPANY}}", company)
    .replaceAll("{{LOCATION}}", location)
    .replaceAll("{{WEBSITE}}", website);
}

/** Splits long values cleanly at word/comma boundaries to fit inside the monospace column budget. */
function wrapValueSegments(
  text: string,
  firstMaxChars: number,
  nextMaxChars: number
): string[] {
  const clean = text.trim();
  if (!clean) return [""];
  if (clean.length <= firstMaxChars) return [clean];

  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  const pushChunk = (limit: number, token: string) => {
    let rest = token;
    while (rest.length > limit) {
      lines.push(rest.slice(0, limit));
      rest = rest.slice(limit);
    }
    return rest;
  };

  for (const word of words) {
    const limit = lines.length === 0 ? firstMaxChars : nextMaxChars;
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= limit) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      const nextLimit = lines.length === 0 ? firstMaxChars : nextMaxChars;
      current = pushChunk(nextLimit, word);
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [clean.slice(0, firstMaxChars)];
}

function fitBudgetText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  if (maxLen <= 1) return text.slice(0, maxLen);
  return `${text.slice(0, maxLen - 1)}…`;
}

export interface TerminalCardLayoutMetrics {
  cardWidth: number;
  cardHeight: number;
  padding: number;
  gap: number;
  imgWidth: number;
  imgHeight: number;
  mediaX: number;
  textX: number;
  textWidth: number;
  cols: number;
  startY: number;
  renderedRows: Array<
    | { kind: "section"; y: number; title: string }
    | { kind: "kv-first"; y: number; keyStr: string; valStr: string }
    | { kind: "kv-cont"; y: number; valStr: string }
    | {
        kind: "pair";
        y: number;
        lk: string;
        lv: string;
        rk: string;
        rv: string;
      }
  >;
}

/** Computes shared layout geometry & auto-wrapped lines for SVG card rendering and media slot sizing. */
export function computeTerminalCardLayout(
  rawConfig: Partial<TerminalCardConfig> | null | undefined,
  creature: CreatureConfig,
  snapshot: GitHubProfileSnapshot | null
): TerminalCardLayoutMetrics {
  const cfg = resolveTerminalCardConfig(rawConfig);
  const cardWidth = 731;
  const padding = 24;
  const gap = 20;
  const imgWidth = cfg.imageWidth;
  const textX = cfg.mediaSide === "left" ? padding + imgWidth + gap : padding;
  const mediaX =
    cfg.mediaSide === "left" ? padding : cardWidth - padding - imgWidth;
  const textWidth = cardWidth - padding * 2 - imgWidth - gap;

  const fontSize = cfg.fontSize;
  const lineHeight = cfg.lineHeight;
  const cols = Math.max(22, Math.floor(textWidth / (fontSize * 0.625)));

  const startY = 36.5;
  let currentY = startY + lineHeight * 2;
  const renderedRows: TerminalCardLayoutMetrics["renderedRows"] = [];

  for (const row of cfg.rows) {
    if (row.kind === "spacer") {
      currentY += lineHeight;
      continue;
    }

    if (row.kind === "section") {
      const title =
        resolveTerminalText(row.title, creature, snapshot).trim() || "Section";
      renderedRows.push({ kind: "section", y: currentY, title });
      currentY += lineHeight;
      continue;
    }

    if (row.kind === "kv") {
      const rawKey = resolveTerminalText(row.key, creature, snapshot).trim();
      const keyStr = rawKey.endsWith(":") ? `${rawKey} ` : `${rawKey}: `;
      const valStr = resolveTerminalText(row.value, creature, snapshot).trim();
      const firstMax = Math.max(10, cols - keyStr.length - 2);
      const contMax = Math.max(14, cols - 4);
      const segments = wrapValueSegments(valStr, firstMax, contMax);

      renderedRows.push({
        kind: "kv-first",
        y: currentY,
        keyStr,
        valStr: segments[0],
      });
      currentY += lineHeight;

      for (let s = 1; s < segments.length; s++) {
        renderedRows.push({
          kind: "kv-cont",
          y: currentY,
          valStr: segments[s],
        });
        currentY += lineHeight;
      }
      continue;
    }

    if (row.kind === "pair") {
      renderedRows.push({
        kind: "pair",
        y: currentY,
        lk: resolveTerminalText(row.leftKey, creature, snapshot).trim(),
        lv: resolveTerminalText(row.leftValue, creature, snapshot).trim(),
        rk: resolveTerminalText(row.rightKey, creature, snapshot).trim(),
        rv: resolveTerminalText(row.rightValue, creature, snapshot).trim(),
      });
      currentY += lineHeight;
    }
  }

  const cardHeight = Math.max(400, Math.round(currentY + 14));
  const imgHeight = cardHeight - padding * 2;

  return {
    cardWidth,
    cardHeight,
    padding,
    gap,
    imgWidth,
    imgHeight,
    mediaX,
    textX,
    textWidth,
    cols,
    startY,
    renderedRows,
  };
}

/** Built-in vector ASCII portrait silhouette fallback before the user uploads an image. */
function buildDefaultAsciiFallback(
  x: number,
  y: number,
  w: number,
  h: number,
  dotColor: string,
  accentColor: string,
  valueColor: string
): string {
  const sampleLines = [
    "@@@@@@%%%%####****++++====----::::....    ....::::----====++++",
    "@@@@%%%%###****+++===----:::....              ....:::----==+++",
    "@@@%%%###***+++===---:::..    ..::++*####*++::..    ..::---===",
    "@@%%###**+++==---::..     .:+*#%@@@@@@@@@@@@@@%#*+:.     .::--",
    "@%%##**++==--::.       :+%@@@@@@@@@@@@@@@@@@@@@@@@@@%+:     .:",
    "%%##**+==--:.        =#@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@#=    .",
    "%##**+==-:.        :#@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@#:   ",
    "##**+==:.         =%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@%=  ",
    "#**+==:          +@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@+ ",
    "**+==:          :@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@:",
    "*+==:           #@@@@@@%#*+=----::::::::----=+*#%@@@@@@@@@@@@#",
    "+==:           :@@@@%+-..                      ..-+%@@@@@@@@@@",
    "==:            *@@%+.      .:--==++++++==--:.      .+%@@@@@@@@",
    "=:             %@@=      :*%@@@@@@@@@@@@@@@@%*:      =@@%@@@@@",
    ":              %@%      =%@@@@@#*+====+*#%@@@@%=      %@@%@@@@",
    "               #@#     .%@@@%+:..      ..:+%@@@%.     #@%@@@@@",
    "               *@#     =@@@+.   .:+==+:.   .+@@@=     #@@@@@@@",
    "               +@%     #@%*    .+@@@@@@+.    *%@#    :%@@@@@@@",
    "               :@%    .%@#.    -@@@@@@@@-    .#@%.   +@@@@@@@@",
    "                %@=   :@%*     :@@@@@@@@:     *%@:  .#@@@@@@@@",
    "                *@%   :%@%      :*@@@@*:      %@@:  *@@@@@@@@@",
    "                 %@*   #@%:       .::.       :%@#  +@@@@@@@@@@",
    "                 +%@+  .%@%-                -%@%. =@@@@@@@@@@@",
    "                  *%@+. .%@%+:.          .:+%@%. -%@@@@@@@@@@%",
    "                   +%@%=..+%@@@#*+=--=+*#%@@@+:.:%@@@@@@@@@@%#",
    "                    .*%@%+-.:=*#%@@@@@@%#*+-..-*@@@@@@@@@@@%*=",
    "                     .:*%@@#*+-..      ..:-+*#@@@@@@@@@@@@#+:.",
    "                      ..-+%@@@@@%##**##%%@@@@@@@@@@@@@@#*=:...",
    "                   .:-=++*#%@@@@@@@@@@@@@@@@@@@@@@@@#*+=--:::.",
    "               .:-=++**#%@@@@@@@@@@@@@@@@@@@@@@%#*++==---::::.",
    "            .:-=++**#%@@@@@@@@@@@@@@@@@@@@%#*++===----::::....",
    "         .:-=+**#%@@@@@@@@@@@@@@@@@@@%#*++===----:::::........",
  ];
  const rowH = Math.max(8.5, h / sampleLines.length);
  const charFont = Math.max(6.8, Math.min(9.5, (w / 62) * 1.62));
  const lines = sampleLines
    .map((line, i) => {
      const ly = (y + 10 + i * rowH).toFixed(2);
      const fill =
        i >= 10 && i <= 25 ? valueColor : i % 3 === 0 ? dotColor : accentColor;
      return `<text x="${(x + w / 2).toFixed(1)}" y="${ly}" text-anchor="middle" fill="${fill}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${charFont.toFixed(2)}" xml:space="preserve">${escapeXml(line)}</text>`;
    })
    .join("\n  ");
  return `<g opacity="0.92">\n  ${lines}\n  </g>`;
}

/** Renders the full standalone SVG for the Terminal / Neofetch profile card. */
export function buildTerminalCardSvg(
  rawConfig: Partial<TerminalCardConfig> | null | undefined,
  creature: CreatureConfig,
  snapshot: GitHubProfileSnapshot | null,
  theme: "dark" | "light",
  mediaDataUri?: string | null
): string {
  const cfg = resolveTerminalCardConfig(rawConfig);
  const colors = theme === "dark" ? cfg.darkColors : cfg.lightColors;
  const layout = computeTerminalCardLayout(cfg, creature, snapshot);

  const {
    cardWidth,
    cardHeight,
    padding,
    imgWidth,
    imgHeight,
    mediaX,
    textX,
    textWidth,
    cols,
    startY,
    renderedRows,
  } = layout;

  const fontSize = cfg.fontSize;
  const resolvedHeader = fitBudgetText(
    resolveTerminalText(cfg.headerText, creature, snapshot).trim() ||
      "user@github",
    cols - 4
  );
  const headerRule = "─".repeat(Math.max(4, cols - resolvedHeader.length - 1));

  const svgRows: string[] = [];
  svgRows.push(
    `<text class="dr-term-info" font-size="${fontSize}" xml:space="preserve" x="${textX}" y="${startY.toFixed(2)}"><tspan fill="${escapeXml(colors.header)}">${escapeXml(resolvedHeader)} </tspan><tspan fill="${escapeXml(colors.dots)}">${escapeXml(headerRule)}</tspan></text>`
  );

  for (const item of renderedRows) {
    const yStr = item.y.toFixed(2);
    if (item.kind === "section") {
      const prefix = `─ ${fitBudgetText(item.title, cols - 6)} `;
      const rule = "─".repeat(Math.max(3, cols - prefix.length));
      svgRows.push(
        `<text class="dr-term-info" font-size="${fontSize}" xml:space="preserve" x="${textX}" y="${yStr}"><tspan fill="${escapeXml(colors.header)}">${escapeXml(prefix)}</tspan><tspan fill="${escapeXml(colors.dots)}">${escapeXml(rule)}</tspan></text>`
      );
      continue;
    }

    if (item.kind === "kv-first") {
      const dotCount = Math.max(
        2,
        cols - item.keyStr.length - item.valStr.length
      );
      const dots = ".".repeat(dotCount);
      svgRows.push(
        `<text class="dr-term-info" font-size="${fontSize}" xml:space="preserve" x="${textX}" y="${yStr}"><tspan fill="${escapeXml(colors.key)}">${escapeXml(item.keyStr)}</tspan><tspan fill="${escapeXml(colors.dots)}">${escapeXml(dots)}</tspan><tspan fill="${escapeXml(colors.value)}">${escapeXml(item.valStr)}</tspan></text>`
      );
      continue;
    }

    if (item.kind === "kv-cont") {
      const indent = " ".repeat(Math.max(0, cols - item.valStr.length));
      svgRows.push(
        `<text class="dr-term-info" font-size="${fontSize}" xml:space="preserve" x="${textX}" y="${yStr}"><tspan fill="${escapeXml(colors.dots)}">${indent}</tspan><tspan fill="${escapeXml(colors.value)}">${escapeXml(item.valStr)}</tspan></text>`
      );
      continue;
    }

    if (item.kind === "pair") {
      const leftBudget = Math.floor((cols - 3) * 0.5);
      const rightBudget = Math.max(10, cols - 3 - leftBudget);
      const lv = fitBudgetText(
        item.lv,
        Math.max(3, leftBudget - item.lk.length - 2)
      );
      const rv = fitBudgetText(
        item.rv,
        Math.max(3, rightBudget - item.rk.length - 2)
      );
      const leftDots = ".".repeat(
        Math.max(2, leftBudget - item.lk.length - lv.length)
      );
      const rightDots = ".".repeat(
        Math.max(2, rightBudget - item.rk.length - rv.length)
      );
      svgRows.push(
        `<text class="dr-term-info" font-size="${fontSize}" xml:space="preserve" x="${textX}" y="${yStr}"><tspan fill="${escapeXml(colors.key)}">${escapeXml(item.lk)}</tspan><tspan fill="${escapeXml(colors.dots)}">${escapeXml(leftDots)}</tspan><tspan fill="${escapeXml(colors.value)}">${escapeXml(lv)}</tspan><tspan fill="${escapeXml(colors.dots)}"> | </tspan><tspan fill="${escapeXml(colors.key)}">${escapeXml(item.rk)}</tspan><tspan fill="${escapeXml(colors.dots)}">${escapeXml(rightDots)}</tspan><tspan fill="${escapeXml(colors.value)}">${escapeXml(rv)}</tspan></text>`
      );
    }
  }

  const mediaElement = mediaDataUri
    ? `<image href="${escapeXml(mediaDataUri)}" x="${mediaX}" y="${padding}" width="${imgWidth}" height="${imgHeight}" preserveAspectRatio="xMidYMid slice" clip-path="url(#terminal-media-clip)"/>`
    : `<g clip-path="url(#terminal-media-clip)">\n  ${buildDefaultAsciiFallback(
        mediaX,
        padding,
        imgWidth,
        imgHeight,
        colors.dots,
        colors.header,
        colors.value
      )}\n  </g>`;

  const safeAria = escapeXml(`${resolvedHeader} profile card`);
  const strokeAttr =
    colors.border && colors.border !== "transparent"
      ? ` stroke="${escapeXml(colors.border)}" stroke-width="1"`
      : "";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}" viewBox="0 0 ${cardWidth} ${cardHeight}" role="img" aria-label="${safeAria}">`,
    `  <defs>`,
    `    <style>`,
    `      .dr-term-info { font-family: ${cfg.fontFamily}; font-weight: ${cfg.fontWeight}; }`,
    `    </style>`,
    `    <clipPath id="terminal-media-clip"><rect x="${mediaX}" y="${padding}" width="${imgWidth}" height="${imgHeight}" rx="${cfg.imageRadius}"/></clipPath>`,
    `    <clipPath id="terminal-text-clip"><rect x="${textX}" y="0" width="${textWidth}" height="${cardHeight}"/></clipPath>`,
    `  </defs>`,
    `  <rect width="${cardWidth}" height="${cardHeight}" rx="${cfg.cardRadius}" fill="${escapeXml(colors.bg)}"${strokeAttr}/>`,
    `  ${mediaElement}`,
    `  <g clip-path="url(#terminal-text-clip)">`,
    `    ${svgRows.join("\n    ")}`,
    `  </g>`,
    `</svg>`,
  ].join("\n");
}
