import { useState, useEffect, useCallback, useRef } from "react";
import { getApiUrl } from "../../../config/apiConfig";

export interface MobilePlatformInfo {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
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

export function canShareVideoFiles(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return getMobilePlatformInfo().isMobile;
  }
  try {
    const probeFile = new File([new Uint8Array([0, 0, 0, 1])], "probe.mp4", {
      type: "video/mp4",
    });
    return navigator.canShare({ files: [probeFile] });
  } catch {
    return false;
  }
}

export function sanitizeMp4Filename(filename?: string): string {
  const raw = (filename || "ZeroEdits_Reel.mp4").trim();
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (/\.(mp4|webm|mov)$/i.test(safe)) return safe;
  return `${safe}.mp4`;
}

export async function prepareVideoFileForShare(
  url: string,
  filename?: string
): Promise<File> {
  const safeName = sanitizeMp4Filename(filename);
  const resolved = url.startsWith("/api/") ? getApiUrl(url) : url;
  const resp = await fetch(resolved, { cache: "no-store" });
  if (!resp.ok) {
    throw new Error(`Could not load video (${resp.status}).`);
  }
  const ctype = (resp.headers.get("content-type") || "").toLowerCase();
  if (ctype.includes("text/html") || ctype.includes("application/json")) {
    throw new Error("Video stream was unavailable.");
  }
  const blob = await resp.blob();
  if (!blob || blob.size < 256) {
    throw new Error("Video file is empty or incomplete.");
  }
  const fileType = safeName.toLowerCase().endsWith(".webm")
    ? "video/webm"
    : "video/mp4";
  return new File([blob], safeName, { type: fileType });
}

export function getGallerySaveHint(): string {
  const { isIOS, isAndroid } = getMobilePlatformInfo();
  if (isIOS) {
    return 'Tap "Save Video" in the iOS Share menu to save directly to your Photos / Gallery.';
  }
  if (isAndroid) {
    return "Select Photos / Gallery in the Android Share menu (or use Save to Files below).";
  }
  return "Opens your device Share sheet to save into Photos / Gallery or share directly.";
}

export interface GalleryShareState {
  canShareFiles: boolean;
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isPrepared: boolean;
  isPreparing: boolean;
  isSharing: boolean;
  feedback: string | null;
  hint: string;
  saveToGallery: () => Promise<void>;
}

/**
 * Pre-caches a File from `url` when `enabled && url` so clicking "Save to Photos / Gallery"
 * invokes `navigator.share({ files: [file] })` synchronously within the user tap gesture.
 */
export function useGalleryShareFile(
  url?: string | null,
  filename?: string,
  enabled: boolean = false,
  title?: string
): GalleryShareState {
  const { isMobile, isIOS, isAndroid } = getMobilePlatformInfo();
  const canShareFiles = canShareVideoFiles();
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const preparedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setFeedback(null);
    if (!enabled || !url || (!canShareFiles && !isMobile)) {
      setPreparedFile(null);
      preparedUrlRef.current = null;
      return;
    }

    let cancelled = false;
    setIsPreparing(true);
    prepareVideoFileForShare(url, filename)
      .then((file) => {
        if (!cancelled) {
          setPreparedFile(file);
          preparedUrlRef.current = url;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreparedFile(null);
          preparedUrlRef.current = null;
        }
      })
      .finally(() => {
        if (!cancelled) setIsPreparing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [url, filename, enabled, canShareFiles, isMobile]);

  const saveToGallery = useCallback(async () => {
    if (!url) return;
    setFeedback(null);

    const shareFile = async (fileToShare: File) => {
      await navigator.share({
        files: [fileToShare],
        title: title || "ZeroEdits Video Reel",
      });
    };

    try {
      setIsSharing(true);

      // Fast path: file is already cached, so navigator.share executes synchronously in this tap gesture
      if (preparedFile && preparedUrlRef.current === url && typeof navigator.share === "function") {
        await shareFile(preparedFile);
        setFeedback(
          isIOS
            ? 'Opened Share menu — tap "Save Video" to add to Photos!'
            : "Shared! Choose Photos / Gallery to save it."
        );
        return;
      }

      // Lazy fetch path if user tapped before pre-cache finished
      const freshFile = await prepareVideoFileForShare(url, filename);
      setPreparedFile(freshFile);
      preparedUrlRef.current = url;

      if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare({ files: [freshFile] }))) {
        await shareFile(freshFile);
        setFeedback(
          isIOS
            ? 'Opened Share menu — tap "Save Video" to add to Photos!'
            : "Shared! Choose Photos / Gallery to save it."
        );
        return;
      }

      // Browser does not support sharing files: trigger standard download fallback
      const a = document.createElement("a");
      a.href = url.startsWith("/api/") ? getApiUrl(url) : url;
      a.download = sanitizeMp4Filename(filename);
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); } catch {}
      }, 1000);
      setFeedback("Your browser doesn't support Share-to-Gallery here; saved to Downloads/Files instead.");
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      if (err?.name === "NotAllowedError") {
        setFeedback('Video is now ready! Tap "Save to Photos / Gallery" again to open the Share menu.');
        return;
      }
      setFeedback("Share-to-Gallery isn't supported in this browser; use Save to Files (.MP4) below.");
    } finally {
      setIsSharing(false);
    }
  }, [url, preparedFile, filename, title, isIOS]);

  return {
    canShareFiles,
    isMobile,
    isIOS,
    isAndroid,
    isPrepared: Boolean(preparedFile && preparedUrlRef.current === url),
    isPreparing,
    isSharing,
    feedback,
    hint: getGallerySaveHint(),
    saveToGallery,
  };
}

