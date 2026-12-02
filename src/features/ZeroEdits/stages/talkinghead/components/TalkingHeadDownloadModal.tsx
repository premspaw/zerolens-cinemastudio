import React from "react";
import { createPortal } from "react-dom";
import { Loader2, CheckCircle2, AlertCircle, Download, Share2 } from "lucide-react";
import { useGalleryShareFile } from "../../../utils/mobileGallerySave";

interface TalkingHeadDownloadModalProps {
  downloadModal: {
    isOpen?: boolean;
    status: "rendering" | "downloading" | "ready" | "error";
    stepMessage?: string;
    progress?: number;
    directUrl?: string;
    blobUrl?: string;
    blob?: Blob | null;
    filename?: string;
    error?: string;
  } | null;
  setDownloadModal: (modal: any) => void;
}

export default function TalkingHeadDownloadModal({
  downloadModal,
  setDownloadModal,
}: TalkingHeadDownloadModalProps) {
  const readyMediaUrl = downloadModal?.blobUrl || downloadModal?.directUrl || "";
  const galleryShare = useGalleryShareFile(
    readyMediaUrl,
    downloadModal?.filename || "ZeroEdits_Reel.mp4",
    Boolean(downloadModal?.isOpen && downloadModal?.status === "ready" && (downloadModal?.blob || readyMediaUrl)),
    downloadModal?.filename,
    downloadModal?.blob
  );

  if (!downloadModal?.isOpen) return null;

  const showGalleryBtn = galleryShare.canShareFiles || galleryShare.isMobile;

  const modalNode = (
    <div className="fixed inset-0 z-[10055] max-lg:pb-[84px] bg-[#0C0C0E]/95 backdrop-blur-md flex flex-col items-center justify-center p-5 text-center text-white select-none animate-fade-in font-['Poppins',sans-serif]">
      <div className="w-full max-w-[340px] max-h-full overflow-y-auto rounded-2xl border border-[#2A2E3D] bg-[#11131A] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col items-center">
        {downloadModal.status === "rendering" || downloadModal.status === "downloading" ? (
          <div className="w-full flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#D5FF40] to-[#C0EC2B] text-[#0A0B0E] grid place-items-center mb-3 shadow-[0_0_25px_rgba(213,255,64,0.4)]">
              <Loader2 size={26} className="animate-spin text-[#0A0B0E]" />
            </div>
            <div className="mono text-[13px] font-black uppercase tracking-wider mb-1 text-white">
              Rendering 1080×1920 Reel
            </div>
            <p className="text-[11px] text-[#C0C2B8] mb-3 leading-snug">
              {downloadModal.stepMessage}
            </p>
            <div className="w-full bg-[#14161D] h-2.5 rounded-full overflow-hidden border border-[#2A2E3D] mb-2">
              <div
                className="h-full rounded-full transition-all duration-200 bg-[#D5FF40]"
                style={{ width: `${downloadModal.progress ?? 0}%` }}
              />
            </div>
            <div className="mono text-[10px] font-bold text-[#D5FF40]">
              {downloadModal.progress ?? 0}% complete • 1080×1920
            </div>
            {downloadModal.directUrl && (
              <button
                type="button"
                onClick={() => {
                  if (downloadModal.directUrl) {
                    window.open(downloadModal.directUrl, "_blank");
                  }
                }}
                className="mt-4 text-[10px] text-[#C0C2B8] hover:text-[#D5FF40] underline cursor-pointer"
              >
                Skip wait and download master reel directly ↗
              </button>
            )}
          </div>
        ) : downloadModal.status === "ready" ? (
          <div className="w-full flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-[#D5FF40]/20 border-2 border-[#D5FF40] grid place-items-center mb-3 shadow-[0_0_25px_rgba(213,255,64,0.3)] text-[#D5FF40]">
              <CheckCircle2 size={30} />
            </div>
            <div className="mono text-[14px] font-black uppercase tracking-wider mb-1 text-white">
              Download Ready!
            </div>
            <p className="text-[11px] text-[#C0C2B8] mb-3.5 leading-relaxed">
              {showGalleryBtn
                ? galleryShare.feedback || galleryShare.hint
                : "Your 1080×1920 reel is ready. Save it to your device below:"}
            </p>

            {showGalleryBtn && (
              <button
                type="button"
                onClick={galleryShare.saveToGallery}
                disabled={galleryShare.isSharing || (galleryShare.isPreparing && !galleryShare.isPrepared)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] font-extrabold text-[12px] flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(213,255,64,0.3)] transition active:scale-95 cursor-pointer mb-2 disabled:opacity-60"
              >
                {galleryShare.isSharing || (galleryShare.isPreparing && !galleryShare.isPrepared) ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Share2 size={15} />
                )}
                <span>
                  {galleryShare.isSharing
                    ? "Opening Share Sheet..."
                    : galleryShare.isPreparing && !galleryShare.isPrepared
                    ? "Preparing for Gallery..."
                    : "Save to Photos / Gallery"}
                </span>
              </button>
            )}

            {/* Direct Files Download */}
            <a
              href={downloadModal.blobUrl || downloadModal.directUrl}
              download={downloadModal.filename}
              className={`w-full py-2.5 px-4 rounded-xl border font-bold text-[12px] flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer mb-2 ${
                showGalleryBtn
                  ? "border-[#2A2E3D] bg-[#181B24] hover:bg-[#222634] text-white"
                  : "border-[#2A2E3D] bg-[#D5FF40] hover:bg-[#C0EC2B] text-[#0A0B0E] shadow-[0_4px_16px_rgba(0,0,0,0.5)]"
              }`}
            >
              <Download size={15} />
              <span>{showGalleryBtn ? "Save to Files (.MP4)" : "Save Video (.MP4)"}</span>
            </a>

            {downloadModal.directUrl && (
              <a
                href={downloadModal.directUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[10.5px] text-[#C0C2B8] hover:text-[#D5FF40] flex items-center gap-1 cursor-pointer py-1"
              >
                <span>Open video in new tab ↗</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setDownloadModal(null)}
              className="mt-2.5 w-full py-2 rounded-xl bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white text-[11px] font-semibold transition cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-950/40 border border-rose-500/50 grid place-items-center mb-3 text-rose-400">
              <AlertCircle size={24} />
            </div>
            <div className="mono text-[12px] font-bold text-rose-300 mb-1">
              {downloadModal.stepMessage}
            </div>
            <p className="text-[11px] text-[#C0C2B8] mb-4 leading-snug">
              {downloadModal.error || "You can download the verified master reel directly below:"}
            </p>
            {downloadModal.directUrl && (
              <a
                href={downloadModal.directUrl}
                download={downloadModal.filename}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-[12px] flex items-center justify-center gap-2 shadow-lg transition cursor-pointer mb-2"
              >
                <Download size={15} />
                <span>Download Master Video Directly</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setDownloadModal(null)}
              className="w-full py-2 rounded-xl bg-[#14161D] hover:bg-[#2A2E3D] border border-[#2A2E3D] text-[#C0C2B8] hover:text-white text-[11px] font-semibold transition cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
}

