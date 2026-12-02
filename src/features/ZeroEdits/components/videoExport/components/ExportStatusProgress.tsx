import React from "react";
import { AlertCircle, CheckCircle2, Download, Loader2, ImageDown } from "lucide-react";
import { StoryboardBeat } from "../videoExportTypes";
import { useGalleryShareFile } from "../../../utils/mobileGallerySave";

interface ExportStatusProgressProps {
  exportError: string | null;
  exportComplete: boolean;
  isExporting: boolean;
  pipelineBRunId?: string;
  phase: "idle" | "composing" | "rendering";
  usedFallback: boolean;
  hasSparkCode: boolean;
  hasMeasuredRemotionProgress: boolean;
  currentFrame: number;
  totalFrames: number;
  progress: number;
  queuePosition?: number | null;
  renderedFps: number;
  exportFormat: "mp4" | "webm";
  downloadUrl: string | null;
  exportedBlob?: Blob | null;
  exportedFilename?: string;
  totalDuration: number;
  outputResolution: string;
  aspectRatio: "9:16" | "16:9";
  activeBeatsList: StoryboardBeat[];
  onCancel: () => void;
  onClose: () => void;
  onStartExport: () => void;
}

export const ExportStatusProgress: React.FC<ExportStatusProgressProps> = ({
  exportError,
  exportComplete,
  isExporting,
  pipelineBRunId,
  phase,
  usedFallback,
  hasSparkCode,
  hasMeasuredRemotionProgress,
  currentFrame,
  totalFrames,
  progress,
  queuePosition = null,
  renderedFps,
  exportFormat,
  downloadUrl,
  exportedBlob,
  exportedFilename,
  totalDuration,
  outputResolution,
  aspectRatio,
  activeBeatsList,
  onCancel,
  onClose,
  onStartExport,
}) => {
  const fileName = exportedFilename || `Zeroedits_${totalDuration}s_Reel.${exportFormat}`;
  const galleryShare = useGalleryShareFile(
    downloadUrl,
    fileName,
    Boolean(exportComplete && (exportedBlob || downloadUrl)),
    "ZeroEdits Reel",
    exportedBlob
  );
  const showGalleryBtn = galleryShare.canShareFiles || galleryShare.isMobile;

  return (
    <div className="w-full text-center space-y-4 font-['Poppins']">
      {exportError ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300 text-[12px] flex items-center gap-2 text-left font-medium">
          <AlertCircle size={16} className="shrink-0 text-rose-400" />
          <span>{exportError}</span>
        </div>
      ) : exportComplete ? (
        <div className="rounded-2xl border border-white/10 bg-[#0C0C0E] p-4 text-white text-center space-y-2.5 shadow-lg">
          <div className="inline-flex items-center gap-2 text-[14px] font-bold text-[#D5FF40]">
            <CheckCircle2 size={18} className="text-[#D5FF40]" />
            <span>Export Ready!</span>
          </div>
          <p className="text-[12px] text-[#C0C2B8] leading-snug">
            {showGalleryBtn
              ? galleryShare.feedback || galleryShare.hint
              : (
                <>
                  Your {renderedFps}fps reel has been generated as a{" "}
                  <strong className="text-white">.{exportFormat.toUpperCase()}</strong> file.
                </>
              )}
          </p>
          {usedFallback && (
            <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5 leading-snug text-left">
              Simplified renderer was used because the full animation could not be composed or rendered.
              This file may differ from the preview — retry the download for the exact version.
            </p>
          )}
          {downloadUrl && (
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
              {showGalleryBtn && (
                <button
                  type="button"
                  onClick={galleryShare.saveToGallery}
                  disabled={galleryShare.isSharing || (galleryShare.isPreparing && !galleryShare.isPrepared)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#D5FF40] hover:bg-[#C0EC2B] text-black text-[12px] font-extrabold shadow-md shadow-[#D5FF40]/20 hover:scale-105 active:scale-95 transition cursor-pointer disabled:opacity-60"
                >
                  {galleryShare.isSharing || (galleryShare.isPreparing && !galleryShare.isPrepared) ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <ImageDown size={14} />
                  )}
                  <span>
                    {galleryShare.isSharing
                      ? "Opening Gallery Menu..."
                      : galleryShare.isPreparing && !galleryShare.isPrepared
                      ? "Preparing for Gallery..."
                      : "Save to Gallery"}
                  </span>
                </button>
              )}
              <a
                href={downloadUrl}
                download={fileName}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border text-[11px] font-bold hover:scale-105 active:scale-95 transition ${
                  showGalleryBtn
                    ? "border-white/15 bg-[#18181B] hover:bg-white/10 text-white"
                    : "border-[#D5FF40]/30 bg-[#D5FF40] text-black shadow-md shadow-[#D5FF40]/20"
                }`}
              >
                <Download size={13} />
                <span>{showGalleryBtn ? "Save to Files (.MP4)" : "Download Again"}</span>
              </a>
            </div>
          )}
        </div>
      ) : isExporting ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#C0C2B8]">
            <span className="flex items-center gap-1.5 font-bold text-white">
              <Loader2 size={13} className="animate-spin text-[#D5FF40]" />
              {pipelineBRunId
                ? "Exporting edited video..."
                : queuePosition && queuePosition > 0
                ? `Queued (#${queuePosition} in line)...`
                : phase === "composing"
                ? "Composing full animation from scenes…"
                : !usedFallback && hasSparkCode && !hasMeasuredRemotionProgress ? "Starting HD render..." : !usedFallback && hasSparkCode ? (progress < 90 ? "Rendering HD video..." : "Finalising MP4...") : `Rendering Frame ${currentFrame} / ${totalFrames}`}
            </span>
            {!pipelineBRunId && !(queuePosition && queuePosition > 0) && (!hasSparkCode || usedFallback || hasMeasuredRemotionProgress) && <span className="font-bold text-[#D5FF40]">{progress}%</span>}
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-black/60 border border-white/10 overflow-hidden">
            <div
              className={`h-full bg-[#D5FF40] transition-all duration-300 ${isExporting && (pipelineBRunId || (queuePosition && queuePosition > 0) || (hasSparkCode && !usedFallback && !hasMeasuredRemotionProgress)) ? "animate-pulse" : ""}`}
              style={isExporting && (pipelineBRunId || (queuePosition && queuePosition > 0) || (hasSparkCode && !usedFallback && !hasMeasuredRemotionProgress)) ? { width: "38%" } : { width: `${progress}%` }}
            />
          </div>

          <div className="text-[10px] text-[#C0C2B8] font-mono">
            {pipelineBRunId
              ? "Preparing the edited video file..."
              : queuePosition && queuePosition > 0
              ? "Waiting for an available render slot..."
              : phase === "composing"
              ? "Building the exact animation you see in the preview…"
              : !usedFallback && hasSparkCode && !hasMeasuredRemotionProgress ? "Preparing high-definition video..." : !usedFallback && hasSparkCode ? "Frame-accurate HD render" : "Encoding canvas fallback"}
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <h4 className="text-[16px] sm:text-[18px] text-white font-semibold">
            Export high-definition video
          </h4>
          <p className="text-[11.5px] sm:text-[12px] text-[#C0C2B8] max-w-[380px] mx-auto leading-relaxed">
            Synthesizes all {activeBeatsList.length || 6} scenes with paper physics, clean typography,
            and {outputResolution} {aspectRatio} framing.
          </p>
        </div>
      )}

      {/* Action Button */}
      {!exportComplete && (
        <div className="w-full pt-2 sm:pt-4 flex gap-2.5 sm:gap-3 sticky bottom-0 bg-[#0C0C0E] pb-1 z-10">
          <button
            type="button"
            onClick={isExporting ? onCancel : onClose}
            className="flex-1 py-2.5 rounded-full border border-white/10 bg-[#18181B] hover:bg-white/10 text-[12px] text-white font-bold transition cursor-pointer"
          >
            {isExporting ? "Cancel export" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={onStartExport}
            disabled={isExporting}
            className="flex-1 py-2.5 rounded-full border border-[#D5FF40]/30 bg-[#D5FF40] hover:bg-[#c2ed2c] text-black text-[12px] font-black uppercase tracking-wider shadow-md shadow-[#D5FF40]/20 transition disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>{pipelineBRunId ? "Exporting..." : `Rendering (${progress}%)...`}</span>
              </>
            ) : (
              <>
                {showGalleryBtn ? <ImageDown size={14} /> : <Download size={14} />}
                <span>{showGalleryBtn ? "Save to Gallery" : "Download MP4 Reel"}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

