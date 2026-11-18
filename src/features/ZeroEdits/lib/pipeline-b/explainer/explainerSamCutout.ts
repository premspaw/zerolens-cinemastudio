import { decodeMaskToRaster, decodeMaskToSVGPath } from '@meta-sam/parser';
import type { SceneSegment } from './explainerTypesAndPalettes';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
}

export function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Traces an exact human head-and-shoulders character cutout silhouette path inside (x, y, w, h).
 * Isolates the speaker character and strips away the rectangular room background corners.
 */
export function traceCharacterSilhouettePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const cx = x + w * 0.5;
  ctx.beginPath();
  // Start at bottom-left torso base
  ctx.moveTo(x + w * 0.04, y + h * 0.94);
  // Left torso & shoulder slope up to left neck
  ctx.bezierCurveTo(
    x + w * 0.01,
    y + h * 0.66,
    x + w * 0.08,
    y + h * 0.49,
    x + w * 0.30,
    y + h * 0.43
  );
  // Left jawline & ear up to left temple
  ctx.bezierCurveTo(
    x + w * 0.23,
    y + h * 0.35,
    x + w * 0.22,
    y + h * 0.19,
    x + w * 0.31,
    y + h * 0.09
  );
  // Top of head crown
  ctx.bezierCurveTo(
    x + w * 0.39,
    y + h * 0.01,
    x + w * 0.61,
    y + h * 0.01,
    x + w * 0.69,
    y + h * 0.09
  );
  // Right temple & ear down to right neck
  ctx.bezierCurveTo(
    x + w * 0.78,
    y + h * 0.19,
    x + w * 0.77,
    y + h * 0.35,
    x + w * 0.70,
    y + h * 0.43
  );
  // Right neck out to right shoulder & torso base
  ctx.bezierCurveTo(
    x + w * 0.92,
    y + h * 0.49,
    x + w * 0.99,
    y + h * 0.66,
    x + w * 0.96,
    y + h * 0.94
  );
  // Smooth rounded bottom base
  ctx.quadraticCurveTo(cx, y + h * 1.0, x + w * 0.04, y + h * 0.94);
  ctx.closePath();
}

export interface SamTrackFrame {
  t: number;
  frameIndex: number;
  b: [number, number, number, number];
  enc: "lossless" | "one_bit";
  payload: string;
  w: number;
  h: number;
}

export interface SamMaskTrack {
  version: 1;
  fps: number;
  sourceWidth: number;
  sourceHeight: number;
  objectId: string;
  union: { nx: number; ny: number; nw: number; nh: number };
  frames: SamTrackFrame[];
}

export const SAM_TRACKS_CACHE = new Map<string, SamMaskTrack>();
const PENDING_TRACK_FETCHES = new Set<string>();

export function getOrFetchSamTrack(url?: string): SamMaskTrack | null {
  if (!url) return null;
  const existing = SAM_TRACKS_CACHE.get(url);
  if (existing) return existing;
  if (typeof window !== "undefined" && !PENDING_TRACK_FETCHES.has(url)) {
    PENDING_TRACK_FETCHES.add(url);
    fetch(url)
      .then(async (r) => {
        if (!r.ok && url.includes("/assets/")) {
          const match = url.match(/\/assets\/([^/]+)\/(sam_track\.json)/);
          if (match) {
            const fallbackResp = await fetch(`/api/pipeline-b/media/${match[1]}/sam-track`);
            if (fallbackResp.ok) return fallbackResp;
          }
        }
        return r;
      })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((data: any) => {
        if (data && Array.isArray(data.frames)) {
          SAM_TRACKS_CACHE.set(url, data as SamMaskTrack);
        }
      })
      .catch(() => {})
      .finally(() => {
        PENDING_TRACK_FETCHES.delete(url);
      });
  }
  return null;
}

export function findClosestTrackFrame(track: SamMaskTrack, currentTime: number): SamTrackFrame | null {
  const frames = track.frames;
  if (!frames || frames.length === 0) return null;
  const targetT = Math.max(0, currentTime);
  const targetIdx = Math.round(targetT * track.fps);

  const direct = frames[targetIdx];
  if (direct && direct.frameIndex === targetIdx) return direct;

  let low = 0;
  let high = frames.length - 1;
  let best = frames[0];
  let minDiff = Math.abs(best.t - targetT);

  while (low <= high) {
    const mid = (low + high) >> 1;
    const f = frames[mid];
    const diff = Math.abs(f.t - targetT);
    if (diff < minDiff) {
      minDiff = diff;
      best = f;
    }
    if (f.t < targetT) {
      low = mid + 1;
    } else if (f.t > targetT) {
      high = mid - 1;
    } else {
      return f;
    }
  }
  return best;
}

interface CachedFrameMask {
  canvas: HTMLCanvasElement;
  path?: Path2D;
  key: string;
}

const DECODED_FRAME_CANVASES = new Map<string, CachedFrameMask>();
const MAX_DECODED_FRAME_CANVASES = 180;

export function getDecodedFrameMask(frame: SamTrackFrame, objectId: string): CachedFrameMask | null {
  if (typeof document === "undefined") return null;
  const key = `${objectId}:${frame.frameIndex}:${frame.w}x${frame.h}:${frame.payload.slice(0, 16)}`;
  const existing = DECODED_FRAME_CANVASES.get(key);
  if (existing) return existing;

  try {
    const maskObj = {
      encoding: frame.enc,
      payload: frame.payload,
      width: frame.w,
      height: frame.h,
    } as const;
    const binaryRaster = decodeMaskToRaster(maskObj);
    if (binaryRaster.length !== frame.w * frame.h) return null;

    const mCanvas = document.createElement("canvas");
    mCanvas.width = frame.w;
    mCanvas.height = frame.h;
    const mCtx = mCanvas.getContext("2d");
    if (!mCtx) return null;

    const rgba = new Uint8ClampedArray(frame.w * frame.h * 4);
    for (let i = 0; i < binaryRaster.length; i++) {
      const alpha = binaryRaster[i] === 1 ? 255 : 0;
      const off = i * 4;
      rgba[off] = alpha;
      rgba[off + 1] = alpha;
      rgba[off + 2] = alpha;
      rgba[off + 3] = alpha;
    }
    mCtx.putImageData(new ImageData(rgba, frame.w, frame.h), 0, 0);

    let path: Path2D | undefined;
    if (typeof Path2D !== "undefined") {
      try {
        const svgStr = decodeMaskToSVGPath(maskObj);
        if (svgStr) path = new Path2D(svgStr);
      } catch {}
    }

    const item: CachedFrameMask = { canvas: mCanvas, path, key };
    if (DECODED_FRAME_CANVASES.size >= MAX_DECODED_FRAME_CANVASES) {
      const firstKey = DECODED_FRAME_CANVASES.keys().next().value;
      if (firstKey) DECODED_FRAME_CANVASES.delete(firstKey);
    }
    DECODED_FRAME_CANVASES.set(key, item);
    return item;
  } catch {
    return null;
  }
}

let cachedCutoutCanvas: HTMLCanvasElement | null = null;
let cachedCutoutCtx: CanvasRenderingContext2D | null = null;
let cachedMaskCanvas: HTMLCanvasElement | null = null;
let cachedMaskPayloadKey: string | null = null;
let cachedSvgPathStr: string | null = null;
let cachedPath2D: Path2D | null = null;

/**
 * Renders the exact SAM 3.1 isolated speaker character onto `ctx` at `(cutX, cutY, cutW, cutH)`.
 * When a frame-by-frame SAM 3.1 track (`sam_track.json`) is available, it continuously tracks and cuts
 * out the character frame-by-frame as they speak and move across the entire video.
 * Otherwise, it falls back to the exact single-frame SAM 3.1 raster mask.
 */
export function drawExactSamCharacterCutout(
  ctx: CanvasRenderingContext2D,
  videoEl: HTMLVideoElement,
  cutX: number,
  cutY: number,
  cutW: number,
  cutH: number,
  samBox?: SceneSegment["samBox"],
  samCutoutImg?: HTMLImageElement,
  accentColor = "#FF5A36",
  highlightColor = "#FFE600",
  currentTime = 0
) {
  if (typeof document === "undefined") return;
  if (!cachedCutoutCanvas) {
    cachedCutoutCanvas = document.createElement("canvas");
    cachedCutoutCtx = cachedCutoutCanvas.getContext("2d", { willReadFrequently: true });
  }
  const offCanvas = cachedCutoutCanvas;
  const offCtx = cachedCutoutCtx;
  if (!offCanvas || !offCtx) return;

  const rw = Math.round(cutW);
  const rh = Math.round(cutH);
  if (offCanvas.width !== rw || offCanvas.height !== rh) {
    offCanvas.width = rw;
    offCanvas.height = rh;
  }
  offCtx.clearRect(0, 0, rw, rh);

  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  const sb = samBox || { normX: 0.0, normY: 0.22, normW: 1.0, normH: 0.76 };
  const pad = 10;
  const availW = rw - pad * 2;
  const availH = rh - pad * 2;

  // 1. Check for Frame-by-Frame SAM 3.1 Track (`sam_track.json`)
  const trackUrl = sb.trackUrl;
  const track = getOrFetchSamTrack(trackUrl);
  const trackFrame = track ? findClosestTrackFrame(track, currentTime) : null;
  const decodedFrame = track && trackFrame ? getDecodedFrameMask(trackFrame, track.objectId) : null;

  offCtx.save();

  if (decodedFrame && trackFrame && track) {
    // Exact frame-by-frame SAM 3.1 mask tracking the moving speaker
    const sx = Math.max(0, trackFrame.b[0] * vw);
    const sy = Math.max(0, trackFrame.b[1] * vh);
    const sw = Math.max(16, Math.min(vw - sx, (trackFrame.b[2] - trackFrame.b[0]) * vw));
    const sh = Math.max(16, Math.min(vh - sy, (trackFrame.b[3] - trackFrame.b[1]) * vh));

    const maskW = trackFrame.w;
    const maskH = trackFrame.h;
    const scale = Math.min(availW / maskW, availH / maskH);
    const drawW = maskW * scale;
    const drawH = maskH * scale;
    const drawX = (rw - drawW) / 2;
    const drawY = rh - drawH - pad;

    offCtx.drawImage(videoEl, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
    offCtx.globalCompositeOperation = "destination-in";
    offCtx.drawImage(decodedFrame.canvas, 0, 0, maskW, maskH, drawX, drawY, drawW, drawH);
    offCtx.globalCompositeOperation = "source-over";

    if (decodedFrame.path) {
      offCtx.save();
      offCtx.globalCompositeOperation = "destination-over";
      offCtx.translate(drawX, drawY);
      offCtx.scale(scale, scale);
      offCtx.lineJoin = "round";
      offCtx.lineCap = "round";
      offCtx.lineWidth = Math.max(8, 12 / scale);
      offCtx.strokeStyle = "#FFFFFF";
      offCtx.stroke(decodedFrame.path);
      offCtx.restore();
    }
  } else {
    // 2. Fallback: Static Single-Frame SAM 3.1 Mask
    const maskW = sb.maskWidth || vw;
    const maskH = sb.maskHeight || vh;

    if (sb.maskPayload && maskW > 0 && maskH > 0) {
      const key = `${maskW}x${maskH}:${sb.maskEncoding || "lossless"}:${sb.maskPayload}`;
      if (cachedMaskPayloadKey !== key || !cachedMaskCanvas) {
        try {
          const maskObj = {
            encoding: sb.maskEncoding || (sb.maskPayload.startsWith("~") ? "lossless" : "one_bit"),
            payload: sb.maskPayload,
            width: maskW,
            height: maskH,
          } as const;
          const binaryRaster = decodeMaskToRaster(maskObj);
          if (binaryRaster.length === maskW * maskH) {
            const mCanvas = document.createElement("canvas");
            mCanvas.width = maskW;
            mCanvas.height = maskH;
            const mCtx = mCanvas.getContext("2d");
            if (mCtx) {
              const rgba = new Uint8ClampedArray(maskW * maskH * 4);
              for (let i = 0; i < binaryRaster.length; i++) {
                const alpha = binaryRaster[i] === 1 ? 255 : 0;
                const offset = i * 4;
                rgba[offset] = alpha;
                rgba[offset + 1] = alpha;
                rgba[offset + 2] = alpha;
                rgba[offset + 3] = alpha;
              }
              mCtx.putImageData(new ImageData(rgba, maskW, maskH), 0, 0);
              cachedMaskCanvas = mCanvas;
              cachedMaskPayloadKey = key;
            }
          }
          if (!sb.maskSvgPath) {
            sb.maskSvgPath = decodeMaskToSVGPath(maskObj);
          }
        } catch {}
      }
    }

    let exactSamPath: Path2D | null = null;
    if (sb.maskSvgPath && typeof Path2D !== "undefined") {
      try {
        if (cachedSvgPathStr !== sb.maskSvgPath || !cachedPath2D) {
          cachedSvgPathStr = sb.maskSvgPath;
          cachedPath2D = new Path2D(sb.maskSvgPath);
        }
        exactSamPath = cachedPath2D;
      } catch {
        exactSamPath = null;
      }
    }

    const sx = Math.max(0, sb.normX * vw);
    const sy = Math.max(0, sb.normY * vh);
    const sw = Math.max(64, Math.min(vw - sx, sb.normW * vw));
    const sh = Math.max(64, Math.min(vh - sy, sb.normH * vh));

    const scale = Math.min(availW / maskW, availH / maskH);
    const drawW = maskW * scale;
    const drawH = maskH * scale;
    const drawX = (rw - drawW) / 2;
    const drawY = rh - drawH - pad;

    if (cachedMaskCanvas) {
      offCtx.drawImage(videoEl, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
      offCtx.globalCompositeOperation = "destination-in";
      offCtx.drawImage(cachedMaskCanvas, 0, 0, maskW, maskH, drawX, drawY, drawW, drawH);
      offCtx.globalCompositeOperation = "source-over";

      if (exactSamPath) {
        offCtx.save();
        offCtx.globalCompositeOperation = "destination-over";
        offCtx.translate(drawX, drawY);
        offCtx.scale(scale, scale);
        offCtx.lineJoin = "round";
        offCtx.lineCap = "round";
        offCtx.lineWidth = Math.max(8, 12 / scale);
        offCtx.strokeStyle = "#FFFFFF";
        offCtx.stroke(exactSamPath);
        offCtx.restore();
      }
    } else if (exactSamPath && maskW > 0 && maskH > 0) {
      offCtx.translate(drawX, drawY);
      offCtx.scale(scale, scale);
      offCtx.lineJoin = "round";
      offCtx.lineCap = "round";
      offCtx.lineWidth = Math.max(8, 12 / scale);
      offCtx.strokeStyle = "#FFFFFF";
      offCtx.stroke(exactSamPath);
      offCtx.clip(exactSamPath);
      offCtx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, maskW, maskH);
    } else if (samCutoutImg && samCutoutImg.complete && samCutoutImg.naturalWidth > 0) {
      offCtx.drawImage(videoEl, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
      offCtx.globalCompositeOperation = "destination-in";
      offCtx.drawImage(samCutoutImg, drawX, drawY, drawW, drawH);
      offCtx.globalCompositeOperation = "source-over";
    } else {
      traceCharacterSilhouettePath(offCtx, 0, 0, rw, rh);
      offCtx.clip();
      offCtx.drawImage(videoEl, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
    }
  }

  offCtx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.82)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(offCanvas, cutX, cutY, cutW, cutH);
  ctx.restore();

  ctx.save();
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 18;
  ctx.drawImage(offCanvas, cutX, cutY, cutW, cutH);
  ctx.restore();
}

/**
 * Picks a distinct animation archetype per scene so Auto-Edit never repeats the same card:
 * 0 = spotlight card, 1 = kinetic big-word stack, 2 = stat counter ring, 3 = orbit/radial nodes, 4 = spoken quote reveal
 */
