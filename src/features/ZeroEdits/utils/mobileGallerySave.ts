import { useState, useEffect, useCallback, useRef } from "react";
import { getApiUrl } from "../../../config/apiConfig";

export type GalleryMediaKind = "video" | "image";

export interface MobilePlatformInfo {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
}

// In-memory cache of prepared File objects keyed by resolved URL so a follow-up tap
// can invoke navigator.share({ files }) synchronously within 0ms of the user gesture.
const preparedFileCache = new Map<string, File>();
const inFlightPrepares = new Map<string, Promise<File>>();
const MAX_PREPARED_CACHE = 12;

export function isMediaPreparedForShare(
  url?: string | null,
  filename?: string | null,
  kindHint: GalleryMediaKind | "auto" = "auto"
): boolean {
  if (!url) return false;
  const kind = inferMediaKind(url, filename, kindHint);
  const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
  return preparedFileCache.has(`${kind}:${resolved}`);
}

function setCachedPreparedFile(key: string, file: File) {
  if (preparedFileCache.size >= MAX_PREPARED_CACHE) {
    const oldestKey = preparedFileCache.keys().next().value;
    if (oldestKey) preparedFileCache.delete(oldestKey);
  }
  preparedFileCache.set(key, file);
}

export function getMobilePlatformInfo(): MobilePlatformInfo {
  if (typeof navigator === "undefined") {
    return { isMobile: false, isIOS: false, isAndroid: false };
  }
  const ua = navigator.userAgent || "";
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobile|webOS|BlackBerry/i.test(ua);
  return { isMobile, isIOS, isAndroid };
}

export function inferMediaKind(
  url?: string | null,
  filename?: string | null,
  hint?: GalleryMediaKind | "auto"
): GalleryMediaKind {
  if (hint === "image" || hint === "video") return hint;
  const check = `${filename || ""} ${url || ""}`.toLowerCase();
  if (
    check.startsWith("data:image/") ||
    /\.(png|jpe?g|webp|gif|heic|avif)(\?|$|\s)/i.test(check)
  ) {
    return "image";
  }
  return "video";
}

export function canShareMediaFiles(kind: GalleryMediaKind = "video"): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return getMobilePlatformInfo().isMobile;
  }
  try {
    const probeFile =
      kind === "image"
        ? new File([new Uint8Array([137, 80, 78, 71])], "probe.png", {
            type: "image/png",
          })
        : new File([new Uint8Array([0, 0, 0, 1])], "probe.mp4", {
            type: "video/mp4",
          });
    return navigator.canShare({ files: [probeFile] });
  } catch {
    return false;
  }
}

export function canShareVideoFiles(): boolean {
  return canShareMediaFiles("video");
}

export function canShareImageFiles(): boolean {
  return canShareMediaFiles("image");
}

export function sanitizeMp4Filename(filename?: string): string {
  const raw = (filename || "ZeroEdits_Reel.mp4").trim();
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (/\.(mp4|webm|mov)$/i.test(safe)) return safe;
  return `${safe}.mp4`;
}

export function sanitizeMediaFilename(
  filename?: string,
  kind: GalleryMediaKind = "video"
): string {
  if (kind === "video") return sanitizeMp4Filename(filename);
  const raw = (filename || "ZeroLens_Image.png").trim();
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (/\.(png|jpe?g|webp|gif)$/i.test(safe)) return safe;
  return `${safe}.png`;
}

/**
 * Converts WebP/unusual image blobs to PNG on iOS so the iOS Share Sheet
 * reliably shows the native "Save Image" action (Photos Camera Roll).
 */
async function normalizeImageBlobForGallery(blob: Blob, safeName: string): Promise<{ blob: Blob; filename: string; mime: string }> {
  const rawType = (blob.type || "").toLowerCase();
  const { isIOS } = getMobilePlatformInfo();

  if (rawType === "image/jpeg" || rawType === "image/jpg") {
    return {
      blob,
      filename: safeName.replace(/\.(png|webp)$/i, ".jpg"),
      mime: "image/jpeg",
    };
  }
  if (rawType === "image/png") {
    return {
      blob,
      filename: safeName.replace(/\.(webp|jpeg|jpg)$/i, ".png"),
      mime: "image/png",
    };
  }

  // Convert WebP / unknown image formats to PNG via canvas on iOS (or when MIME is missing)
  if ((isIOS && rawType === "image/webp") || !rawType.startsWith("image/")) {
    try {
      const bitmapUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = bitmapUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width || 1080;
        canvas.height = img.naturalHeight || img.height || 1080;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const pngBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), "image/png")
          );
          if (pngBlob && pngBlob.size > 0) {
            return {
              blob: pngBlob,
              filename: safeName.replace(/\.[a-z0-9]+$/i, ".png"),
              mime: "image/png",
            };
          }
        }
      } finally {
        URL.revokeObjectURL(bitmapUrl);
      }
    } catch {
      // Fall through with original blob
    }
  }

  const fallbackMime = rawType.startsWith("image/") ? rawType : "image/png";
  return { blob, filename: safeName, mime: fallbackMime };
}

async function readResponseBlobWithProgress(
  resp: Response,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const totalHeader = Number(resp.headers.get("content-length") || 0);
  if (!onProgress || !resp.body || typeof resp.body.getReader !== "function" || !totalHeader || totalHeader <= 0) {
    const blob = await resp.blob();
    onProgress?.(100);
    return blob;
  }
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let lastReported = -1;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      const pct = Math.min(99, Math.round((received / totalHeader) * 100));
      if (pct !== lastReported) {
        lastReported = pct;
        onProgress(pct);
      }
    }
  }
  onProgress(100);
  const ctype = resp.headers.get("content-type") || "";
  return new Blob(chunks as BlobPart[], ctype ? { type: ctype } : undefined);
}

export async function prepareMediaFileForShare(
  url: string,
  filename?: string,
  kindHint: GalleryMediaKind | "auto" = "auto",
  onProgress?: (pct: number) => void
): Promise<File> {
  const kind = inferMediaKind(url, filename, kindHint);
  const safeName = sanitizeMediaFilename(filename, kind);
  const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
  const cacheKey = `${kind}:${resolved}`;

  const cached = preparedFileCache.get(cacheKey);
  if (cached) {
    onProgress?.(100);
    return cached;
  }

  // Deduplicate concurrent taps on the same URL so repeated clicks never spawn
  // multiple simultaneous 50MB downloads over mobile data.
  const existing = inFlightPrepares.get(cacheKey);
  if (existing) {
    return existing;
  }

  const work = (async () => {
    let resp: Response;
    const isLocalUri = resolved.startsWith("blob:") || resolved.startsWith("data:");
    try {
      // Allow browser HTTP cache reuse so videos already buffered in <video> don't re-download from scratch
      resp = isLocalUri ? await fetch(resolved) : await fetch(resolved);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    } catch (directErr) {
      // Fallback via backend proxy if direct R2/external URL has CORS restrictions
      if (/^https?:\/\//i.test(resolved) && typeof window !== "undefined" && !resolved.startsWith(window.location.origin) && !resolved.includes("/api/proxy-image")) {
        const proxyUrl = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(resolved)}&cors=1`);
        const proxyResp = await fetch(proxyUrl);
        if (!proxyResp.ok) throw directErr;
        resp = proxyResp;
      } else {
        throw directErr;
      }
    }

    const ctype = (resp.headers.get("content-type") || "").toLowerCase();
    if (ctype.includes("text/html") || ctype.includes("application/json")) {
      throw new Error(kind === "image" ? "Image was unavailable." : "Video stream was unavailable.");
    }

    const rawBlob = await readResponseBlobWithProgress(resp, onProgress);
    if (!rawBlob || rawBlob.size < 128) {
      throw new Error(kind === "image" ? "Image file is empty." : "Video file is empty or incomplete.");
    }

    let file: File;
    if (kind === "image") {
      const normalized = await normalizeImageBlobForGallery(rawBlob, safeName);
      file = new File([normalized.blob], normalized.filename, { type: normalized.mime });
    } else {
      const fileType = safeName.toLowerCase().endsWith(".webm")
        ? "video/webm"
        : "video/mp4";
      file = new File([rawBlob], safeName, { type: fileType });
    }

    setCachedPreparedFile(cacheKey, file);
    return file;
  })();

  inFlightPrepares.set(cacheKey, work);
  try {
    return await work;
  } finally {
    inFlightPrepares.delete(cacheKey);
  }
}

export async function prepareVideoFileForShare(
  url: string,
  filename?: string
): Promise<File> {
  return prepareMediaFileForShare(url, filename, "video");
}

export function getGallerySaveHint(kind: GalleryMediaKind = "video"): string {
  const { isIOS, isAndroid } = getMobilePlatformInfo();
  const actionLabel = kind === "image" ? "Save Image" : "Save Video";
  if (isIOS) {
    return `Tap "${actionLabel}" in the iOS Share menu to save straight to your Photos gallery.`;
  }
  if (isAndroid) {
    return `Choose Photos / Gallery in the Android Share sheet to save directly to your main gallery.`;
  }
  return "Opens your device Share sheet to save into Photos / Gallery.";
}

export function buildProxyDownloadUrl(url: string, filename: string): string {
  if (!url) return "";
  if (url.startsWith("blob:") || url.startsWith("data:")) return url;
  if (url.startsWith("/api/")) {
    const resolved = getApiUrl(url);
    if (resolved.includes("/api/proxy-image") && !/[?&]download=/i.test(resolved)) {
      const sep = resolved.includes("?") ? "&" : "?";
      return `${resolved}${sep}download=${encodeURIComponent(filename)}`;
    }
    return resolved;
  }
  if (/^https?:\/\//i.test(url)) {
    if (url.includes("/api/proxy-image")) {
      if (/[?&]download=/i.test(url)) return url;
      const sep = url.includes("?") ? "&" : "?";
      return `${url}${sep}download=${encodeURIComponent(filename)}`;
    }
    return getApiUrl(
      `/api/proxy-image?url=${encodeURIComponent(url)}&download=${encodeURIComponent(filename)}`
    );
  }
  return url;
}

export function triggerDirectFileDownload(url: string, filename: string) {
  const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
  const a = document.createElement("a");
  a.href = resolved;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {}
  }, 1000);
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const blobUrl = URL.createObjectURL(blob);
  triggerDirectFileDownload(blobUrl, filename);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {}
  }, 60000);
}

export interface SaveMediaToGalleryOptions {
  url?: string | null;
  blob?: Blob | null;
  filename?: string;
  kind?: GalleryMediaKind | "auto";
  title?: string;
  onProgress?: (pct: number) => void;
}

export interface SaveMediaToGalleryResult {
  status: "shared" | "downloaded" | "needs_tap" | "cancelled" | "error";
  message?: string;
  file?: File;
}

/**
 * One-shot helper for saving a video or image to the device Photos / Main Gallery
 * on iOS & Android via Web Share Level 2, falling back to direct download on desktop.
 */
export async function saveMediaToGallery({
  url,
  blob,
  filename,
  kind: kindHint = "auto",
  title,
  onProgress,
}: SaveMediaToGalleryOptions): Promise<SaveMediaToGalleryResult> {
  const kind = inferMediaKind(url, filename, kindHint);
  const safeName = sanitizeMediaFilename(filename, kind);
  const { isMobile, isIOS, isAndroid } = getMobilePlatformInfo();
  const actionLabel = kind === "image" ? "Save Image" : "Save Video";

  const tryNativeShare = async (fileToShare: File): Promise<SaveMediaToGalleryResult | null> => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return null;
    }
    if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [fileToShare] })) {
      return null;
    }
    try {
      // On iOS Safari, passing `title` alongside `files` can cause the Share Sheet to treat
      // the share as a mixed bundle and hide "Save Video" / "Save Image" (showing only "Save to Files").
      // Sharing `{ files: [fileToShare] }` alone guarantees the Photos action appears.
      const sharePayload: ShareData = isIOS
        ? { files: [fileToShare] }
        : {
            files: [fileToShare],
            title: title || (kind === "image" ? "ZeroLens Image" : "ZeroLens Video"),
          };
      await navigator.share(sharePayload);
      return {
        status: "shared",
        file: fileToShare,
        message: isIOS
          ? `Opened Share menu — tap "${actionLabel}" to save to Photos!`
          : "Saved / shared to your Gallery!",
      };
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return { status: "cancelled", file: fileToShare };
      }
      if (err?.name === "NotAllowedError" || err?.name === "InvalidStateError") {
        return {
          status: "needs_tap",
          file: fileToShare,
          message: `Ready! Tap "Save to Gallery" once more to open "${actionLabel}".`,
        };
      }
      return null;
    }
  };

  try {
    // Android Chrome & Desktop: stream remote media directly via the attachment download endpoint
    // in 0ms! Android's native Download Manager saves straight to Downloads & indexes into Gallery/Photos
    // immediately without buffering 50–100 MB in JS RAM or expiring the Web Share user gesture.
    if (!blob && url && !isIOS && /^https?:\/\//i.test(url)) {
      triggerDirectFileDownload(buildProxyDownloadUrl(url, safeName), safeName);
      onProgress?.(100);
      return {
        status: "downloaded",
        message: isAndroid
          ? "Download started — check your notification bar / Gallery!"
          : "Download started!",
      };
    }

    let fileToShare: File | null = null;
    if (blob) {
      if (kind === "image") {
        const norm = await normalizeImageBlobForGallery(blob, safeName);
        fileToShare = new File([norm.blob], norm.filename, { type: norm.mime });
      } else {
        const fileType = safeName.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";
        fileToShare = new File([blob], safeName, { type: fileType });
      }
      if (url) {
        const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
        setCachedPreparedFile(`${kind}:${resolved}`, fileToShare);
      }
    } else if (url) {
      if (isIOS && canShareMediaFiles(kind)) {
        fileToShare = await prepareMediaFileForShare(url, safeName, kind, onProgress);
      }
    }

    if (fileToShare && isIOS) {
      const shareResult = await tryNativeShare(fileToShare);
      if (shareResult) return shareResult;
    }

    // Desktop or browsers without Web Share file support: download cleanly
    if (blob) {
      triggerBlobDownload(blob, safeName);
      return { status: "downloaded", message: "Saved to device." };
    }

    if (url) {
      if (/^https?:\/\//i.test(url)) {
        triggerDirectFileDownload(buildProxyDownloadUrl(url, safeName), safeName);
        return { status: "downloaded", message: "Download started." };
      }
      const file = fileToShare || (await prepareMediaFileForShare(url, safeName, kind, onProgress));
      triggerBlobDownload(file, file.name);
      return { status: "downloaded", file, message: "Saved to device." };
    }

    return { status: "error", message: "No media available to save." };
  } catch (err: any) {
    if (url) {
      triggerDirectFileDownload(buildProxyDownloadUrl(url, safeName), safeName);
      return { status: "downloaded", message: "Download started." };
    }
    return { status: "error", message: err?.message || "Could not save media." };
  }
}

export interface GalleryShareState {
  canShareFiles: boolean;
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  mediaKind: GalleryMediaKind;
  isPrepared: boolean;
  isPreparing: boolean;
  isSharing: boolean;
  feedback: string | null;
  hint: string;
  saveToGallery: () => Promise<void>;
}

/**
 * Pre-caches a File (video or image) from `preloadedBlob` or `url` when `enabled` so clicking
 * "Save to Photos / Gallery" invokes `navigator.share({ files: [file] })`
 * synchronously within the user tap gesture (0ms — never blocked by iOS Safari).
 */
export function useGalleryShareFile(
  url?: string | null,
  filename?: string,
  enabled: boolean = false,
  title?: string,
  preloadedBlobOrKind?: Blob | null | GalleryMediaKind | "auto",
  explicitKind: GalleryMediaKind | "auto" = "auto",
  mobileGalleryOnly = false
): GalleryShareState {
  const preloadedBlob = preloadedBlobOrKind instanceof Blob ? preloadedBlobOrKind : null;
  const kindHint: GalleryMediaKind | "auto" =
    typeof preloadedBlobOrKind === "string" ? preloadedBlobOrKind : explicitKind;

  const { isMobile, isIOS, isAndroid } = getMobilePlatformInfo();
  const mediaKind = inferMediaKind(url, filename, kindHint);
  const canShareFiles = canShareMediaFiles(mediaKind);
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const preparedKeyRef = useRef<string | null>(null);
  const activeKey = preloadedBlob ? `blob:${preloadedBlob.size}:${filename || ""}` : url || null;

  useEffect(() => {
    setFeedback(null);
    if (!enabled || (!preloadedBlob && !url) || !isMobile || !canShareFiles) {
      setPreparedFile(null);
      preparedKeyRef.current = null;
      setIsPreparing(false);
      return;
    }

    let cancelled = false;
    setIsPreparing(true);

    const buildPromise = preloadedBlob
      ? (async () => {
          const safeName = sanitizeMediaFilename(filename, mediaKind);
          if (mediaKind === "image") {
            const norm = await normalizeImageBlobForGallery(preloadedBlob, safeName);
            return new File([norm.blob], norm.filename, { type: norm.mime });
          }
          const fileType = safeName.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";
          return new File([preloadedBlob], safeName, { type: fileType });
        })()
      : prepareMediaFileForShare(url!, filename, mediaKind);

    buildPromise
      .then((file) => {
        if (!cancelled) {
          setPreparedFile(file);
          preparedKeyRef.current = activeKey;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreparedFile(null);
          preparedKeyRef.current = null;
        }
      })
      .finally(() => {
        if (!cancelled) setIsPreparing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [url, preloadedBlob, activeKey, filename, enabled, canShareFiles, isMobile, mediaKind]);

  const saveToGallery = useCallback(async () => {
    if (!preloadedBlob && !url) return;
    setFeedback(null);
    const actionLabel = mediaKind === "image" ? "Save Image" : "Save Video";
    const safeName = sanitizeMediaFilename(filename, mediaKind);
    const requiresNativeShare = mobileGalleryOnly && isMobile;
    const unsupportedMessage = "This browser can’t save directly to your gallery. Open this page in your device’s browser and try again.";
    if (requiresNativeShare && !canShareFiles) {
      setFeedback(unsupportedMessage);
      return;
    }

    const canNativeShareFile = (fileToShare: File) =>
      isMobile &&
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      (!navigator.canShare || navigator.canShare({ files: [fileToShare] }));

    const shareFile = async (fileToShare: File) => {
      // On iOS Safari, pass ONLY `files` so the Share Sheet always shows "Save Video" / "Save Image"
      const sharePayload: ShareData = isIOS
        ? { files: [fileToShare] }
        : {
            files: [fileToShare],
            title: title || (mediaKind === "image" ? "ZeroLens Image" : "ZeroEdits Video Reel"),
          };
      await navigator.share(sharePayload);
    };

    let activeFile: File | null =
      preparedFile && preparedKeyRef.current === activeKey ? preparedFile : null;

    try {
      setIsSharing(true);

      // Fast path: file is already cached, so navigator.share executes synchronously in this tap gesture
      if (activeFile) {
        if (canNativeShareFile(activeFile)) {
          await shareFile(activeFile);
          setFeedback(
            isIOS
              ? `Choose "${actionLabel}" in the share menu to save to Photos.`
              : "Choose Photos or Gallery in the share menu."
          );
          return;
        }
        if (requiresNativeShare) {
          setFeedback(unsupportedMessage);
          return;
        }
        triggerBlobDownload(activeFile, activeFile.name || safeName);
        setFeedback("Saved to Downloads / Files.");
        return;
      }

      // Build/fetch file if user tapped before pre-cache finished (or on desktop/non-share browsers)
      let freshFile: File;
      if (preloadedBlob) {
        if (mediaKind === "image") {
          const norm = await normalizeImageBlobForGallery(preloadedBlob, safeName);
          freshFile = new File([norm.blob], norm.filename, { type: norm.mime });
        } else {
          const fileType = safeName.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";
          freshFile = new File([preloadedBlob], safeName, { type: fileType });
        }
      } else {
        freshFile = await prepareMediaFileForShare(url!, filename, mediaKind);
      }
      activeFile = freshFile;
      setPreparedFile(freshFile);
      preparedKeyRef.current = activeKey;

      if (canNativeShareFile(freshFile)) {
        await shareFile(freshFile);
        setFeedback(
          isIOS
            ? `Choose "${actionLabel}" in the share menu to save to Photos.`
            : "Choose Photos or Gallery in the share menu."
        );
        return;
      }

      if (requiresNativeShare) {
        setFeedback(unsupportedMessage);
        return;
      }
      // Browser does not support sharing files (or desktop responsive view): trigger clean download
      triggerBlobDownload(freshFile, freshFile.name || safeName);
      setFeedback("Saved to Downloads / Files.");
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      if (err?.name === "NotAllowedError" || err?.name === "InvalidStateError") {
        setFeedback(`Ready! Tap "Save to Gallery" once more to open "${actionLabel}".`);
        return;
      }
      // If we already prepared the file on a mobile browser that supports file sharing,
      // don't silently dump it into Files — prompt one quick tap so Web Share runs in 0ms.
      if (activeFile && canNativeShareFile(activeFile)) {
        setFeedback(`Ready! Tap "Save to Gallery" once more to open "${actionLabel}".`);
        return;
      }
      if (requiresNativeShare) {
        setFeedback("Could not prepare this video for your gallery. Try again.");
        return;
      }
      // Graceful download fallback if Web Share is unsupported (e.g. desktop / embedded WebView)
      if (activeFile) {
        triggerBlobDownload(activeFile, activeFile.name || safeName);
        setFeedback("Saved to Downloads / Files.");
        return;
      }
      if (preloadedBlob) {
        triggerBlobDownload(preloadedBlob, safeName);
        setFeedback("Saved to Downloads / Files.");
        return;
      }
      if (url) {
        triggerDirectFileDownload(buildProxyDownloadUrl(url, safeName), safeName);
        setFeedback("Download started — check your Downloads / Files.");
        return;
      }
      setFeedback("Could not save media. Try the download button next to it.");
    } finally {
      setIsSharing(false);
    }
  }, [url, preloadedBlob, activeKey, preparedFile, filename, title, isMobile, isIOS, mediaKind, mobileGalleryOnly, canShareFiles]);

  return {
    canShareFiles,
    isMobile,
    isIOS,
    isAndroid,
    mediaKind,
    isPrepared: Boolean(preparedFile && preparedKeyRef.current === activeKey),
    isPreparing,
    isSharing,
    feedback,
    hint: getGallerySaveHint(mediaKind),
    saveToGallery,
  };
}
