import React from "react";
import { Loader2, CheckCircle2, X, Download, AlertCircle } from "lucide-react";
import { getApiUrl } from "../../../config/apiConfig";

export interface DownloadNotificationState {
  isOpen: boolean;
  filename: string;
  message?: string;
  status: "downloading" | "ready" | "error";
  downloadUrl: string;
}

export interface StudioDownloadNotificationProps {
  notification: DownloadNotificationState | null;
  onClose: () => void;
}

export default function StudioDownloadNotification({
  notification,
  onClose,
}: StudioDownloadNotificationProps) {
  if (!notification?.isOpen) return null;

  const resolvedDownloadUrl = notification.downloadUrl.startsWith("/api/")
    ? getApiUrl(notification.downloadUrl)
    : notification.downloadUrl;
  const isMobileBrowser =
    typeof navigator !== "undefined" &&
    /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);

  return (
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] max-w-sm md:top-auto md:left-auto md:translate-x-0 md:translate-y-0 md:bottom-6 md:right-6 md:w-full z-[99999] bg-[#14161D] text-white border-2 border-[#D5FF40] rounded-2xl p-4 shadow-[0_15px_50px_rgba(0,0,0,0.85)] animate-fade-in flex flex-col gap-2.5">
      <div className="flex items-center justify-between border-b border-[#2A2E3D] pb-2">
        <div className="flex items-center gap-2">
          {notification.status === "downloading" ? (
            <div className="w-5 h-5 rounded-full bg-[#D5FF40]/20 grid place-items-center">
              <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
            </div>
          ) : notification.status === "error" ? (
            <div className="w-5 h-5 rounded-full bg-rose-500/20 grid place-items-center">
              <AlertCircle size={13} className="text-rose-400" />
            </div>
          ) : (
            <div className="w-5 h-5 rounded-full bg-emerald-500/20 grid place-items-center">
              <CheckCircle2 size={13} className="text-emerald-400" />
            </div>
          )}
          <span className="mono text-[11px] font-bold tracking-wider uppercase text-white">
            {notification.status === "downloading"
              ? "DOWNLOADING REEL"
              : notification.status === "error"
              ? "DOWNLOAD ERROR"
              : "DOWNLOAD READY"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-full hover:bg-[#1C1F2B] grid place-items-center text-white/60 hover:text-white transition cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>
      <div className="text-[12px] space-y-0.5">
        <p className="font-bold text-white truncate">{notification.filename}</p>
        <p className="text-[11px] text-[#C0C2B8]">{notification.message}</p>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <a
          href={resolvedDownloadUrl}
          download={notification.filename}
          onClick={async (e) => {
            if (
              !resolvedDownloadUrl.startsWith("blob:") &&
              !resolvedDownloadUrl.startsWith("data:")
            ) {
              if (isMobileBrowser) {
                // Allow native mobile browser attachment download directly from the server URL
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
                      try {
                        document.body.removeChild(a);
                      } catch {}
                      setTimeout(() => {
                        try { URL.revokeObjectURL(blobUrl); } catch {}
                      }, 60000);
                    }, 1000);
                    return;
                  }
                }
              } catch (_) {}
              window.location.href = resolvedDownloadUrl;
            }
          }}
          className="flex-1 py-2 px-3 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] mono text-[11px] font-bold text-center transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
        >
          <Download size={13} />
          <span>Save Video (.MP4)</span>
        </a>
        <a
          href={resolvedDownloadUrl}
          target="_blank"
          rel="noreferrer"
          className="py-2 px-3 rounded-xl bg-[#0A0B0E] border border-[#2A2E3D] hover:bg-[#1C1F2B] text-white mono text-[11px] text-center transition cursor-pointer"
        >
          Open ↗
        </a>
      </div>
    </div>
  );
}

