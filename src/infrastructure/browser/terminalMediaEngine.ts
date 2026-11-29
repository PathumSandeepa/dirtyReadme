import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  recolorSpriteRgba,
  renderCreatureFrameRgba,
} from "@/domain/creature/animationEngine";
import type { CreatureConfig } from "@/domain/creature/entities";
import { getSpriteKey } from "@/domain/creature/services";
import type { TerminalCardConfig } from "@/domain/profile/entities";
import { resolveTerminalCardConfig } from "@/domain/profile/terminalCardSvg";
import { loadCreatureSprite } from "@/infrastructure/browser/spriteLoader";

const ASCII_RAMP = " .:-=+*#%@";

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image."));
    img.src = src;
  });
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0.1;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Converts an uploaded local image file into a compact data URL sized cleanly for in-SVG embedding. */
export async function fileToOptimizedDataUrl(
  file: File,
  maxDim = 640
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round((img.width || 1) * scale));
    const h = Math.max(1, Math.round((img.height || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(img, 0, 0, w, h);
    const webpUrl = canvas.toDataURL("image/webp", 0.85);
    if (webpUrl.startsWith("data:image/webp")) {
      return webpUrl;
    }
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const srcRatio = (img.width || 1) / (img.height || 1);
  const dstRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.width || targetW;
  let sh = img.height || targetH;

  if (srcRatio > dstRatio) {
    sw = sh * dstRatio;
    sx = ((img.width || sw) - sw) / 2;
  } else {
    sh = sw / dstRatio;
    sy = ((img.height || sh) - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

/** Renders the terminal card left/right media panel as a self-contained data URI for dark or light SVG cards. */
export async function renderTerminalCardMediaDataUri(
  rawConfig: Partial<TerminalCardConfig> | null | undefined,
  creatureConfig: CreatureConfig,
  theme: "dark" | "light"
): Promise<string | null> {
  if (typeof document === "undefined") return null;

  const cfg = resolveTerminalCardConfig(rawConfig);
  const colors = theme === "dark" ? cfg.darkColors : cfg.lightColors;

  const baseHeight = Math.max(
    352,
    cfg.rows.filter((r) => r.kind !== "spacer").length * cfg.lineHeight + 52
  );
  const slotW = cfg.imageWidth;
  const slotH = Math.max(352, baseHeight);
  const outW = slotW * 2;
  const outH = slotH * 2;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return null;

  // 1. System creature source with free 360-degree rotation and optional horizontal flip
  if (cfg.mediaSource === "creature") {
    try {
      const sprite = await loadCreatureSprite(
        getSpriteKey(creatureConfig.creature, creatureConfig.view)
      );
      const recolored = recolorSpriteRgba(sprite, creatureConfig);
      const frameRgba = renderCreatureFrameRgba(recolored, creatureConfig, 0, {
        skipHud: true,
      });

      const logicalCanvas = document.createElement("canvas");
      logicalCanvas.width = LOGICAL_WIDTH;
      logicalCanvas.height = LOGICAL_HEIGHT;
      const lctx = logicalCanvas.getContext("2d");
      if (!lctx) return null;
      const imgData = lctx.createImageData(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      imgData.data.set(frameRgba);
      lctx.putImageData(imgData, 0, 0);

      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, outW, outH);

      const rad = (cfg.creatureRotation * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(rad));
      const absSin = Math.abs(Math.sin(rad));
      const rotW = LOGICAL_WIDTH * absCos + LOGICAL_HEIGHT * absSin;
      const rotH = LOGICAL_WIDTH * absSin + LOGICAL_HEIGHT * absCos;
      const fitScale = Math.min(outW / rotW, outH / rotH) * 1.12;

      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate(rad);
      ctx.scale(cfg.creatureFlipX ? -1 : 1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        logicalCanvas,
        (-LOGICAL_WIDTH * fitScale) / 2,
        (-LOGICAL_HEIGHT * fitScale) / 2,
        LOGICAL_WIDTH * fitScale,
        LOGICAL_HEIGHT * fitScale
      );
      ctx.restore();

      const webp = outCanvas.toDataURL("image/webp", 0.92);
      return webp.startsWith("data:image/webp")
        ? webp
        : outCanvas.toDataURL("image/png");
    } catch {
      return null;
    }
  }

  // 2. Uploaded photo/image source (Original cover crop OR ASCII portrait conversion)
  if (!cfg.imageDataUrl) {
    return null;
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(cfg.imageDataUrl);
  } catch {
    return null;
  }

  if (cfg.imageStyle === "original") {
    drawCoverImage(ctx, img, outW, outH);
    const webp = outCanvas.toDataURL("image/webp", 0.92);
    return webp.startsWith("data:image/webp")
      ? webp
      : outCanvas.toDataURL("image/png");
  }

  // ASCII Portrait conversion matching sanszerif style
  const asciiBg = colors.bg;
  const bgLum = getRelativeLuminance(asciiBg);
  const isLightSurface = bgLum >= 0.5;

  const cols = 56;
  const rows = Math.max(36, Math.round((cols * slotH) / slotW * 0.56));

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = cols;
  sampleCanvas.height = rows;
  const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!sctx) return null;
  drawCoverImage(sctx, img, cols, rows);

  const pixels = sctx.getImageData(0, 0, cols, rows).data;
  let minLum = 255;
  let maxLum = 0;
  const lums = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lums[i] = lum;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
  }
  const lumSpan = Math.max(24, maxLum - minLum);

  ctx.fillStyle = asciiBg;
  ctx.fillRect(0, 0, outW, outH);

  const cellW = outW / cols;
  const cellH = outH / rows;
  const glyphSize = Math.max(7, cellH * 1.08);
  ctx.font = `600 ${glyphSize.toFixed(1)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const norm = (lums[idx] - minLum) / lumSpan;
      const tone = isLightSurface ? 1 - norm : norm;
      const charIdx = Math.min(
        ASCII_RAMP.length - 1,
        Math.max(0, Math.round(tone * (ASCII_RAMP.length - 1)))
      );
      const ch = ASCII_RAMP[charIdx];
      if (ch === " ") continue;

      if (cfg.asciiColorMode === "tinted") {
        const p = idx * 4;
        let r = pixels[p];
        let g = pixels[p + 1];
        let b = pixels[p + 2];
        if (!isLightSurface) {
          r = Math.min(255, Math.round(r * 0.85 + 45));
          g = Math.min(255, Math.round(g * 0.85 + 45));
          b = Math.min(255, Math.round(b * 0.85 + 45));
        } else {
          r = Math.round(r * 0.72);
          g = Math.round(g * 0.72);
          b = Math.round(b * 0.72);
        }
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      } else {
        ctx.fillStyle = colors.value;
      }

      ctx.fillText(ch, col * cellW, row * cellH);
    }
  }

  return outCanvas.toDataURL("image/png");
}
