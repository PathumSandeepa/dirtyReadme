import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  getLoopDurationMs,
  recolorSpriteRgba,
  renderCreatureFrameRgba,
} from "@/domain/creature/animationEngine";
import type { CreatureConfig } from "@/domain/creature/entities";
import { getSpriteKey } from "@/domain/creature/services";
import type { TerminalCardConfig } from "@/domain/profile/entities";
import {
  computeTerminalCardLayout,
  resolveTerminalCardConfig,
} from "@/domain/profile/terminalCardSvg";
import { blobToBase64 } from "@/infrastructure/browser/downloadAdapter";
import { loadCreatureSprite } from "@/infrastructure/browser/spriteLoader";
import {
  assembleAnimatedWebP,
  extractSingleWebPFrame,
  type ParsedWebPFrame,
} from "@/infrastructure/browser/webpEncoder";
import type { GitHubProfileSnapshot } from "@/infrastructure/github/githubClient";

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
  maxDim = 960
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
    const webpUrl = canvas.toDataURL("image/webp", 0.9);
    if (webpUrl.startsWith("data:image/webp")) {
      return webpUrl;
    }
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Crops an image source using exact pixel coordinates from the crop modal. */
export async function cropImageToDataUrl(
  sourceDataUrl: string,
  area: { x: number; y: number; width: number; height: number },
  maxDim = 640
): Promise<string> {
  const img = await loadImageElement(sourceDataUrl);
  const sw = Math.max(1, Math.round(area.width));
  const sh = Math.max(1, Math.round(area.height));
  const sx = Math.max(0, Math.round(area.x));
  const sy = Math.max(0, Math.round(area.y));
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  const webp = canvas.toDataURL("image/webp", 0.88);
  return webp.startsWith("data:image/webp")
    ? webp
    : canvas.toDataURL("image/png");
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
  theme: "dark" | "light",
  snapshot: GitHubProfileSnapshot | null = null
): Promise<string | null> {
  if (typeof document === "undefined") return null;

  const cfg = resolveTerminalCardConfig(rawConfig);
  const colors = theme === "dark" ? cfg.darkColors : cfg.lightColors;
  const layout = computeTerminalCardLayout(cfg, creatureConfig, snapshot);

  const slotW = layout.imgWidth;
  const slotH = layout.imgHeight;
  const outW = slotW * 2;
  const outH = slotH * 2;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return null;

  // 1. System creature source: animated multi-frame WebP loop centered on union bounding box with rotate & flip
  if (cfg.mediaSource === "creature") {
    try {
      const sprite = await loadCreatureSprite(
        getSpriteKey(creatureConfig.creature, creatureConfig.view)
      );
      const recolored = recolorSpriteRgba(sprite, creatureConfig);

      // Find union opaque bounding box across key animation phases so swimming stays centered & unclipped
      let minX = LOGICAL_WIDTH;
      let maxX = -1;
      let minY = LOGICAL_HEIGHT;
      let maxY = -1;
      for (const phase of [0, 0.25, 0.5, 0.75]) {
        const probeRgba = renderCreatureFrameRgba(recolored, creatureConfig, phase, {
          skipHud: true,
        });
        for (let y = 0; y < LOGICAL_HEIGHT; y++) {
          for (let x = 0; x < LOGICAL_WIDTH; x++) {
            const a = probeRgba[(y * LOGICAL_WIDTH + x) * 4 + 3];
            if (a > 24) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
      }
      if (maxX < minX || maxY < minY) {
        minX = 0;
        minY = 0;
        maxX = LOGICAL_WIDTH - 1;
        maxY = LOGICAL_HEIGHT - 1;
      }

      const bboxW = maxX - minX + 1;
      const bboxH = maxY - minY + 1;

      const logicalCanvas = document.createElement("canvas");
      logicalCanvas.width = LOGICAL_WIDTH;
      logicalCanvas.height = LOGICAL_HEIGHT;
      const lctx = logicalCanvas.getContext("2d");
      if (!lctx) return null;
      const imgData = lctx.createImageData(LOGICAL_WIDTH, LOGICAL_HEIGHT);

      const cropCanvas = document.createElement("canvas");
      cropCanvas.width = bboxW;
      cropCanvas.height = bboxH;
      const cctx = cropCanvas.getContext("2d");
      if (!cctx) return null;

      const animW = Math.round(slotW * 1.5);
      const animH = Math.round(slotH * 1.5);
      const animCanvas = document.createElement("canvas");
      animCanvas.width = animW;
      animCanvas.height = animH;
      const animCtx = animCanvas.getContext("2d");
      if (!animCtx) return null;

      const rad = (cfg.creatureRotation * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(rad));
      const absSin = Math.abs(Math.sin(rad));
      const rotW = bboxW * absCos + bboxH * absSin;
      const rotH = bboxW * absSin + bboxH * absCos;

      const drawPhaseCentered = (
        targetCtx: CanvasRenderingContext2D,
        targetW: number,
        targetH: number,
        phase: number
      ) => {
        const frameRgba = renderCreatureFrameRgba(
          recolored,
          creatureConfig,
          phase,
          { skipHud: true }
        );
        imgData.data.set(frameRgba);
        lctx.putImageData(imgData, 0, 0);
        cctx.clearRect(0, 0, bboxW, bboxH);
        cctx.drawImage(
          logicalCanvas,
          minX,
          minY,
          bboxW,
          bboxH,
          0,
          0,
          bboxW,
          bboxH
        );

        const fitScale = Math.min((targetW * 0.86) / rotW, (targetH * 0.86) / rotH);
        targetCtx.fillStyle = colors.bg;
        targetCtx.fillRect(0, 0, targetW, targetH);
        targetCtx.save();
        targetCtx.translate(targetW / 2, targetH / 2);
        targetCtx.rotate(rad);
        targetCtx.scale(cfg.creatureFlipX ? -1 : 1, cfg.creatureFlipY ? -1 : 1);
        targetCtx.imageSmoothingEnabled = false;
        targetCtx.drawImage(
          cropCanvas,
          (-bboxW * fitScale) / 2,
          (-bboxH * fitScale) / 2,
          bboxW * fitScale,
          bboxH * fitScale
        );
        targetCtx.restore();
      };

      try {
        const frameCount = 16;
        const durationMs = getLoopDurationMs(creatureConfig.animationSpeed);
        const frameDelayMs = Math.max(24, Math.round(durationMs / frameCount));
        const parsedFrames: ParsedWebPFrame[] = [];

        for (let i = 0; i < frameCount; i++) {
          drawPhaseCentered(animCtx, animW, animH, i / frameCount);
          const frameBlob = await new Promise<Blob>((resolve, reject) => {
            animCanvas.toBlob(
              (b) =>
                b ? resolve(b) : reject(new Error("WebP frame encoding failed.")),
              "image/webp",
              0.9
            );
          });
          const buf = new Uint8Array(await frameBlob.arrayBuffer());
          parsedFrames.push(extractSingleWebPFrame(buf));
        }

        const webpBytes = assembleAnimatedWebP(
          animW,
          animH,
          parsedFrames,
          frameDelayMs
        );
        const animBlob = new Blob([new Uint8Array(webpBytes)], {
          type: "image/webp",
        });
        const b64 = await blobToBase64(animBlob);
        return `data:image/webp;base64,${b64}`;
      } catch {
        drawPhaseCentered(ctx, outW, outH, 0);
        const webp = outCanvas.toDataURL("image/webp", 0.92);
        return webp.startsWith("data:image/webp")
          ? webp
          : outCanvas.toDataURL("image/png");
      }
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

  // ASCII Portrait conversion: draw with exact cover-crop dimensions first so aspect ratio matches Original 1:1
  const asciiBg = colors.bg;
  const bgLum = getRelativeLuminance(asciiBg);
  const isLightSurface = bgLum >= 0.5;

  const coverCanvas = document.createElement("canvas");
  coverCanvas.width = outW;
  coverCanvas.height = outH;
  const coverCtx = coverCanvas.getContext("2d", { willReadFrequently: true });
  if (!coverCtx) return null;
  drawCoverImage(coverCtx, img, outW, outH);
  const coverPixels = coverCtx.getImageData(0, 0, outW, outH).data;

  const cols = Math.max(38, Math.round(slotW / 4.6));
  const cellW = outW / cols;
  const cellH = cellW * 1.72;
  const rows = Math.max(24, Math.floor(outH / cellH));
  const adjustedCellH = outH / rows;

  const lums = new Float32Array(cols * rows);
  const cellRgb = new Uint8Array(cols * rows * 3);
  let minLum = 255;
  let maxLum = 0;

  for (let row = 0; row < rows; row++) {
    const py = Math.min(
      outH - 1,
      Math.max(0, Math.floor((row + 0.5) * adjustedCellH))
    );
    for (let col = 0; col < cols; col++) {
      const px = Math.min(
        outW - 1,
        Math.max(0, Math.floor((col + 0.5) * cellW))
      );
      const srcIdx = (py * outW + px) * 4;
      const r = coverPixels[srcIdx];
      const g = coverPixels[srcIdx + 1];
      const b = coverPixels[srcIdx + 2];
      const cellIdx = row * cols + col;
      cellRgb[cellIdx * 3] = r;
      cellRgb[cellIdx * 3 + 1] = g;
      cellRgb[cellIdx * 3 + 2] = b;

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lums[cellIdx] = lum;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;
    }
  }
  const lumSpan = Math.max(24, maxLum - minLum);

  ctx.fillStyle = asciiBg;
  ctx.fillRect(0, 0, outW, outH);

  const glyphSize = Math.max(7, adjustedCellH * 1.06);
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
        let r = cellRgb[idx * 3];
        let g = cellRgb[idx * 3 + 1];
        let b = cellRgb[idx * 3 + 2];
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

      ctx.fillText(ch, col * cellW, row * adjustedCellH);
    }
  }

  return outCanvas.toDataURL("image/png");
}
