import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Loader2, CheckCircle2, X, Download, AlertCircle, ImageDown } from "lucide-react";
import { getApiUrl } from "../../../config/apiConfig";
import { useGalleryShareFile } from "../utils/mobileGallerySave";

export interface DownloadNotificationState {
  isOpen: boolean;
  filename: string;
  message?: string;
  status: "downloading" | "ready" | "error";
  downloadUrl: string;
  blob?: Blob | null;
}

export interface StudioDownloadNotificationProps {
  notification: DownloadNotificationState | null;
  onClose: () => void;
}

export default function StudioDownloadNotification({
  notification,
  onClose,
}: StudioDownloadNotificationProps) {
  const resolvedDownloadUrl = notification?.downloadUrl
    ? (notification.downloadUrl.startsWith("/api/")
        ? getApiUrl(notification.downloadUrl)
        : notification.downloadUrl)
    : "";

  const galleryShare = useGalleryShareFile(
    resolvedDownloadUrl,
    notification?.filename,
    Boolean(notification?.isOpen && notification?.status === "ready" && (notification?.blob || resolvedDownloadUrl)),
    notification?.filename,
    notification?.blob
  );

  const isMobileBrowser =
    galleryShare.isMobile ||
    (typeof navigator !== "undefined" &&
      /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent));

  useEffect(() => {
    if (!notification?.isOpen) return;
    if (notification.status === "downloading") return;
    if (notification.status === "ready" && (galleryShare.isSharing || galleryShare.isPreparing)) return;

    const timeoutMs =
      notification.status === "error"
        ? 4500
        : isMobileBrowser
          ? 20000
          : 3000;

    const timer = setTimeout(() => {
      onClose();
    }, timeoutMs);
    return () => clearTimeout(timer);
  }, [
    notification?.isOpen,
    notification?.status,
    notification?.downloadUrl,
    galleryShare.isSharing,
    galleryShare.isPreparing,
    isMobileBrowser,
    onClose,
  ]);

  if (!notification?.isOpen) return null;

  const showGalleryBtn = galleryShare.canShareFiles || isMobileBrowser;
  const isError = notification.status === "error";
  const isReady = notification.status === "ready";

  const borderClass = isError
    ? "border-rose-500/55"
    : isReady
      ? "border-[#00FF87]/50"
      : "border-[#D5FF40]/50";

  const badgeClass = isError
    ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
    : isReady
      ? "border-[#00FF87]/40 bg-[#00FF87]/15 text-[#00FF87]"
      : "border-[#D5FF40]/40 bg-[#D5FF40]/15 text-[#D5FF40]";

  const badgeLabel = isError ? "ERR" : isReady ? "SAVED" : "EXPORT";
  const statusText = isError
    ? notification.message || "Download failed"
    : isReady
      ? (showGalleryBtn ? "Reel ready to save" : notification.filename || "Downloaded MP4")
      : "Preparing MP4…";

  const capsuleNode = (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] md:bottom-5 inset-x-0 md:left-auto md:right-5 z-[100018] flex justify-center md:justify-end px-3 md:px-0 pointer-events-none">
      <div
        role={isError ? "alert" : "status"}
        aria-live="polite"
        className={`pointer-events-auto inline-flex items-center gap-2 max-w-[min(92vw,340px)] bg-[#0E1119]/95 backdrop-blur-xl text-white border ${borderClass} rounded-full px-2.5 py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.78)] transition-all`}
      >
        <div
          className={`w-5 h-5 rounded-full shrink-0 grid place-items-center ${
            isError
              ? "bg-rose-500/15 text-rose-400"
              : isReady
                ? "bg-[#00FF87]/15 text-[#00FF87]"
                : "bg-[#D5FF40]/15 text-[#D5FF40]"
          }`}
        >
          {notification.status === "downloading" ? (
            <Loader2 size={12} className="animate-spin" />
          ) : isError ? (
            <AlertCircle size={12} />
          ) : (
            <CheckCircle2 size={12} />
          )}
        </div>

        <span
          className={`mono text-[8.5px] font-extrabold tracking-wider uppercase px-1.5 py-0.5 rounded-full border shrink-0 leading-none ${badgeClass}`}
        >
          {badgeLabel}
        </span>

        <span
          className="text-[11px] font-semibold text-white/95 truncate max-w-[140px]"
          title={notification.message || notification.filename}
        >
          {statusText}
        </span>

        {isReady && showGalleryBtn && (
          <button
            type="button"
            onClick={async () => {
              await galleryShare.saveToGallery();
            }}
            disabled={galleryShare.isSharing || (galleryShare.isPreparing && !galleryShare.isPrepared)}
            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#D5FF40] hover:bg-[#E5FF7A] text-[#0A0B0E] px-2 py-0.5 mono text-[9.5px] font-extrabold transition active:scale-95 cursor-pointer disabled:opacity-60"
          >
            {galleryShare.isSharing || (galleryShare.isPreparing && !galleryShare.isPrepared) ? (
              <Loader2 size={10} className="animate-spin" />
            ) : (
              <ImageDown size={10} />
            )}
            <span>
              {galleryShare.isPreparing && !galleryShare.isPrepared ? "Prep…" : "Save"}
            </span>
          </button>
        )}

        {isReady && resolvedDownloadUrl && (
          <a
            href={resolvedDownloadUrl}
            download={notification.filename}
            onClick={async (e) => {
              if (
                !resolvedDownloadUrl.startsWith("blob:") &&
                !resolvedDownloadUrl.startsWith("data:")
              ) {
                if (isMobileBrowser) {
                  setTimeout(onClose, 700);
                  return;
                }
                e.preventDefault();
                try {
                  const res = await fetch(resolvedDownloadUrl, { cache: "no-store" });
                  const ctype = (res.headers.get("content-type") || "").toLowerCase();
                  if (res.ok && !ctype.includes("text/html") && !ctype.includes("application/json")) {
                    const blob = await res.blob();
                    if (blob.size >= 4096) {
                      const blobUrl = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = blobUrl;
                      a.download = notification.filename;
                      document.body.appendChild(a);
                      a.click();
                      setTimeout(() => {
                        try { document.body.removeChild(a); } catch {}
                        setTimeout(() => {
                          try { URL.revokeObjectURL(blobUrl); } catch {}
                        }, 60000);
                      }, 1000);
                      setTimeout(onClose, 600);
                      return;
                    }
                  }
                } catch (_) {}
                window.location.href = resolvedDownloadUrl;
                setTimeout(onClose, 600);
                return;
              }
              setTimeout(onClose, 600);
            }}
            className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 hover:bg-white/20 text-white px-2 py-0.5 mono text-[9.5px] font-bold transition cursor-pointer"
          >
            <Download size={10} />
            <span>MP4</span>
          </a>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss download notification"
          className="w-4 h-4 rounded-full hover:bg-white/10 grid place-items-center text-white/50 hover:text-white transition cursor-pointer shrink-0"
        >
          <X size={10} />
        </button>
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(capsuleNode, document.body);
  }
  return capsuleNode;
}

