import React from "react";
import { Maximize2, X } from "lucide-react";

interface ExportMinimizedPillProps {
  exportComplete: boolean;
  exportError: string | null;
  isExporting: boolean;
  pipelineBRunId?: string;
  hasSparkCode: boolean;
  usedFallback: boolean;
  hasMeasuredRemotionProgress: boolean;
  progress: number;
  onMaximize: () => void;
  onCancel: () => void;
}

export const ExportMinimizedPill: React.FC<ExportMinimizedPillProps> = ({
  exportComplete,
  exportError,
  isExporting,
  pipelineBRunId,
  hasSparkCode,
  usedFallback,
  hasMeasuredRemotionProgress,
  progress,
  onMaximize,
  onCancel,
}) => {
  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:bottom-4 md:right-4 z-[60] rounded-2xl border border-white/10 bg-[#0C0C0E]/95 backdrop-blur-md p-3 shadow-2xl flex items-center gap-3 font-['Poppins']">
      <div className="min-w-0">
        <p className="text-[10px] font-bold text-white">
          {exportComplete ? "Export ready" : exportError || "Exporting video"}
        </p>
        {isExporting && (
          <p className="text-[10px] text-[#D5FF40]">
            {pipelineBRunId
              ? "Export in progress"
              : hasSparkCode && !usedFallback && !hasMeasuredRemotionProgress
              ? "Starting render"
              : `${progress}% complete`}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onMaximize}
        aria-label="Restore export window"
        className="h-8 w-8 rounded-full bg-[#18181B] grid place-items-center border border-white/10 text-white hover:bg-white/10 transition"
      >
        <Maximize2 size={14} />
      </button>
      {isExporting && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel export"
          className="h-8 w-8 rounded-full bg-rose-500/20 text-rose-300 grid place-items-center border border-rose-500/30 hover:bg-rose-500/30 transition"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
};

