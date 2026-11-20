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
const MAX_PREPARED_CACHE = 12;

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

export async function prepareMediaFileForShare(
  url: string,
  filename?: string,
  kindHint: GalleryMediaKind | "auto" = "auto"
): Promise<File> {
  const kind = inferMediaKind(url, filename, kindHint);
  const safeName = sanitizeMediaFilename(filename, kind);
  const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
  const cacheKey = `${kind}:${resolved}`;

  const cached = preparedFileCache.get(cacheKey);
  if (cached) return cached;

  let resp: Response;
  try {
    resp = await fetch(resolved, { cache: "no-store" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  } catch (directErr) {
    // Fallback via backend proxy if direct R2/external URL has CORS restrictions
    if (/^https?:\/\//i.test(resolved) && typeof window !== "undefined" && !resolved.startsWith(window.location.origin) && !resolved.includes("/api/proxy-image")) {
      const proxyUrl = getApiUrl(`/api/proxy-image?url=${encodeURIComponent(resolved)}&cors=1`);
      const proxyResp = await fetch(proxyUrl, { cache: "no-store" });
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

  const rawBlob = await resp.blob();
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

export function triggerDirectFileDownload(url: string, filename: string) {
  const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
  const a = document.createElement("a");
  a.href = resolved;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {}
  }, 1000);
}

export interface SaveMediaToGalleryOptions {
  url?: string | null;
  blob?: Blob | null;
  filename?: string;
  kind?: GalleryMediaKind | "auto";
  title?: string;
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
}: SaveMediaToGalleryOptions): Promise<SaveMediaToGalleryResult> {
  const kind = inferMediaKind(url, filename, kindHint);
  const safeName = sanitizeMediaFilename(filename, kind);
  const { isMobile, isIOS } = getMobilePlatformInfo();
  const actionLabel = kind === "image" ? "Save Image" : "Save Video";

  const tryNativeShare = async (fileToShare: File): Promise<SaveMediaToGalleryResult | null> => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return null;
    }
    if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [fileToShare] })) {
      return null;
    }
    try {
      await navigator.share({
        files: [fileToShare],
        title: title || (kind === "image" ? "ZeroLens Image" : "ZeroLens Video"),
      });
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
      if (err?.name === "NotAllowedError") {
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
      if (isMobile && canShareMediaFiles(kind)) {
        fileToShare = await prepareMediaFileForShare(url, safeName, kind);
      }
    }

    if (fileToShare && isMobile) {
      const shareResult = await tryNativeShare(fileToShare);
      if (shareResult) return shareResult;
    }

    // Desktop or browsers without Web Share file support: download cleanly
    if (blob) {
      const blobUrl = URL.createObjectURL(blob);
      triggerDirectFileDownload(blobUrl, safeName);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      }, 10000);
      return { status: "downloaded", message: "Saved to device." };
    }

    if (url) {
      const file = fileToShare || (await prepareMediaFileForShare(url, safeName, kind));
      const blobUrl = URL.createObjectURL(file);
      triggerDirectFileDownload(blobUrl, file.name);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      }, 10000);
      return { status: "downloaded", file, message: "Saved to device." };
    }

    return { status: "error", message: "No media available to save." };
  } catch (err: any) {
    if (url) {
      const fallbackUrl = url.includes("?") ? `${url}&download=1` : `${url}?download=1`;
      triggerDirectFileDownload(fallbackUrl, safeName);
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
  explicitKind: GalleryMediaKind | "auto" = "auto"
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
    if (!enabled || (!preloadedBlob && !url) || (!canShareFiles && !isMobile)) {
      setPreparedFile(null);
      preparedKeyRef.current = null;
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

    const shareFile = async (fileToShare: File) => {
      await navigator.share({
        files: [fileToShare],
        title: title || (mediaKind === "image" ? "ZeroLens Image" : "ZeroEdits Video Reel"),
      });
    };

    try {
      setIsSharing(true);

      // Fast path: file is already cached, so navigator.share executes synchronously in this tap gesture
      if (preparedFile && preparedKeyRef.current === activeKey && typeof navigator.share === "function") {
        await shareFile(preparedFile);
        setFeedback(
          isIOS
            ? `Opened Share menu — tap "${actionLabel}" to save to Photos!`
            : "Shared! Choose Photos / Gallery to save it."
        );
        return;
      }

      // Build/fetch file if user tapped before pre-cache finished
      let freshFile: File;
      if (preloadedBlob) {
        const safeName = sanitizeMediaFilename(filename, mediaKind);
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
      setPreparedFile(freshFile);
      preparedKeyRef.current = activeKey;

      if (
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [freshFile] }))
      ) {
        await shareFile(freshFile);
        setFeedback(
          isIOS
            ? `Opened Share menu — tap "${actionLabel}" to save to Photos!`
            : "Shared! Choose Photos / Gallery to save it."
        );
        return;
      }

      // Browser does not support sharing files: trigger standard download fallback
      const blobUrl = URL.createObjectURL(freshFile);
      triggerDirectFileDownload(blobUrl, freshFile.name);
      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      }, 10000);
      setFeedback("Your browser doesn't support Share-to-Gallery here; saved to Downloads/Files instead.");
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      if (err?.name === "NotAllowedError") {
        setFeedback(`Ready! Tap "Save to Gallery" again to open "${actionLabel}".`);
        return;
      }
      setFeedback("Share-to-Gallery isn't supported in this browser; use Save to Files below.");
    } finally {
      setIsSharing(false);
    }
  }, [url, preloadedBlob, activeKey, preparedFile, filename, title, isIOS, mediaKind]);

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
