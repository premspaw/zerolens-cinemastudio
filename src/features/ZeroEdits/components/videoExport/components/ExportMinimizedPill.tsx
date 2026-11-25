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
  queuePosition?: number | null;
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
  queuePosition = null,
  onMaximize,
  onCancel,
}) => {
  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+76px)] md:bottom-4 inset-x-0 md:left-auto md:right-4 z-[100010] flex justify-center md:justify-end px-3 md:px-0 pointer-events-none font-['Poppins']">
      <div className="pointer-events-auto inline-flex items-center gap-2.5 max-w-[min(92vw,310px)] rounded-full border border-white/15 bg-[#0E1119]/95 backdrop-blur-xl px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.75)]">
        <span className="mono rounded-full border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-[#D5FF40] shrink-0">
          {exportComplete ? "READY" : exportError ? "ERR" : "EXPORT"}
        </span>
        <div className="min-w-0 flex items-center gap-1.5">
          <p className="text-[11px] font-semibold text-white truncate max-w-[130px]">
            {exportComplete ? "Export ready" : exportError || "Exporting"}
          </p>
          {isExporting && (
            <p className="mono text-[10px] font-bold text-[#D5FF40] shrink-0">
              {pipelineBRunId
                ? "Running"
                : queuePosition && queuePosition > 0
                ? `Q#${queuePosition}`
                : hasSparkCode && !usedFallback && !hasMeasuredRemotionProgress
                ? "Init"
                : `${progress}%`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onMaximize}
          aria-label="Restore export window"
          className="h-6 w-6 rounded-full bg-[#181B24] grid place-items-center border border-white/10 text-white hover:bg-white/15 transition shrink-0 cursor-pointer"
        >
          <Maximize2 size={11} />
        </button>
        {isExporting && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel export"
            className="h-6 w-6 rounded-full bg-rose-500/20 text-rose-300 grid place-items-center border border-rose-500/30 hover:bg-rose-500/30 transition shrink-0 cursor-pointer"
          >
            <X size={11} />
          </button>
        )}
      </div>
    </div>
  );
};

